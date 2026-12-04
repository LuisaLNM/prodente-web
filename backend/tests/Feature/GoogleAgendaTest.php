<?php

namespace Tests\Feature;

use App\Models\Atendimento;
use App\Models\IntegracaoGoogle;
use App\Models\Usuario;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Integração com o Google Agenda, com o Google simulado (Http::fake):
 * nenhum teste fala com o Google de verdade.
 */
class GoogleAgendaTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    protected string $seeder = DatabaseSeeder::class;

    private const AGENDA = 'https://www.googleapis.com/auth/calendar.events';

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.google.client_id' => 'id-de-teste', 'services.google.client_secret' => 'segredo-de-teste']);
    }

    /** Volta do Google com o "state" certo, logado como o admin. */
    private function voltarDoGoogle()
    {
        return $this->actingAs(Usuario::where('Login', 'richard')->first())
            ->withSession(['google_state' => 'estado-de-teste'])
            ->get('/google/callback?code=codigo-de-teste&state=estado-de-teste');
    }

    /** Resposta do endpoint de token do Google, com os escopos que a pessoa liberou. */
    private function tokenGoogle(string $escopos): array
    {
        $payload = rtrim(strtr(base64_encode(json_encode(['email' => 'dentista@exemplo.com'])), '+/', '-_'), '=');

        return [
            'access_token' => 'acesso-de-teste',
            'refresh_token' => 'refresh-de-teste',
            'scope' => $escopos,
            'id_token' => "cabecalho.{$payload}.assinatura",
        ];
    }

    private function futurosAgendados(): int
    {
        return Atendimento::where('DataHora', '>=', now()->startOfDay())->where('Status', 'Agendado')->limit(60)->get()->count();
    }

    public function test_sem_permissao_da_agenda_nao_conecta_e_explica(): void
    {
        Http::fake([
            'oauth2.googleapis.com/token' => Http::response($this->tokenGoogle('openid email')),
            'oauth2.googleapis.com/revoke' => Http::response([]),
            'www.googleapis.com/*' => Http::response([], 500),
        ]);

        $this->voltarDoGoogle()->assertRedirectContains('google=sem-permissao');

        $this->assertSame(0, IntegracaoGoogle::count());
        Http::assertSent(fn (Request $r) => str_contains($r->url(), '/revoke')); // desfaz a autorização incompleta
        Http::assertNotSent(fn (Request $r) => str_contains($r->url(), '/calendar/'));
    }

    public function test_ao_conectar_envia_os_proximos_atendimentos_de_uma_vez(): void
    {
        Http::fake([
            'oauth2.googleapis.com/token' => Http::response($this->tokenGoogle('openid email '.self::AGENDA)),
            'www.googleapis.com/*' => Http::response(['id' => 'ok']),
        ]);
        $total = $this->futurosAgendados();
        $this->assertGreaterThan(10, $total, 'o seed deveria ter atendimentos futuros');

        $this->voltarDoGoogle()->assertRedirectContains('google=ok&enviados='.$total);

        $this->assertSame('dentista@exemplo.com', IntegracaoGoogle::first()->EmailGoogle);
        $this->assertSame($total, Atendimento::whereNotNull('GoogleEventId')->count());
        // Só o primeiro nome vai para o Google (LGPD): nada de CPF no evento.
        Http::assertSent(fn (Request $r) => str_contains($r->url(), '/calendar/') && ! str_contains($r->body(), 'CPF'));
    }

    public function test_falha_no_google_nao_marca_atendimento_como_sincronizado(): void
    {
        Http::fake([
            'oauth2.googleapis.com/token' => Http::response($this->tokenGoogle('openid email '.self::AGENDA)),
            'www.googleapis.com/*' => Http::response(['error' => ['message' => 'insufficient scopes']], 403),
        ]);

        $this->voltarDoGoogle()->assertRedirectContains('google=ok&enviados=0');

        $this->assertSame(0, Atendimento::whereNotNull('GoogleEventId')->count());
    }

    public function test_evento_existente_e_atualizado_em_vez_de_duplicado(): void
    {
        Http::fake([
            'oauth2.googleapis.com/token' => Http::response($this->tokenGoogle('openid email '.self::AGENDA)),
            'www.googleapis.com/*' => fn (Request $r) => $r->method() === 'POST' ? Http::response([], 409) : Http::response(['id' => 'ok']),
        ]);
        $total = $this->futurosAgendados();

        $this->voltarDoGoogle()->assertRedirectContains('enviados='.$total);

        Http::assertSent(fn (Request $r) => $r->method() === 'PUT' && str_contains($r->url(), '/events/prodente'));
    }

    public function test_quando_o_google_pede_calma_espera_e_reenvia(): void
    {
        $chamadas = 0;
        Http::fake([
            'oauth2.googleapis.com/token' => Http::response($this->tokenGoogle('openid email '.self::AGENDA)),
            // As 5 primeiras inserções levam "Rate Limit Exceeded"; depois o Google aceita.
            'www.googleapis.com/*' => function () use (&$chamadas) {
                return ++$chamadas <= 5
                    ? Http::response(['error' => ['code' => 403, 'errors' => [['reason' => 'rateLimitExceeded']]]], 403)
                    : Http::response(['id' => 'ok']);
            },
        ]);
        $total = $this->futurosAgendados();

        $this->voltarDoGoogle()->assertRedirectContains('enviados='.$total);

        $this->assertSame($total, Atendimento::whereNotNull('GoogleEventId')->count());
    }
}
