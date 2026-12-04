<?php

namespace App\Services;

use App\Models\Atendimento;
use App\Models\IntegracaoGoogle;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Pool;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Integração externa: Google Calendar (API REST + OAuth 2.0).
 *
 * Fluxo:
 *  1. urlAutorizacao(): manda o admin para a tela de consentimento do Google.
 *  2. O Google devolve um "code" no /google/callback; trocarCodigo() troca esse
 *     code por um refresh_token (guardado CRIPTOGRAFADO na tabela integracao_google).
 *  3. Sempre que um atendimento muda, sincronizar() cria/atualiza/apaga o evento
 *     na agenda de cada admin conectado. O admin vê tudo no app Google Agenda do celular.
 *
 * Usamos o cliente HTTP do Laravel em vez do pacote google/apiclient (que tem
 * centenas de MB e estouraria o limite de tamanho de função da Vercel).
 * Todas as URLs são fixas: o usuário nunca escolhe para onde o servidor faz requisição (anti-SSRF).
 */
class GoogleCalendar
{
    private const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';

    private const TOKEN = 'https://oauth2.googleapis.com/token';

    private const REVOKE = 'https://oauth2.googleapis.com/revoke';

    private const API = 'https://www.googleapis.com/calendar/v3/calendars/';

    /** Só pedimos permissão para EVENTOS da agenda (princípio do menor privilégio). */
    private const ESCOPO_AGENDA = 'https://www.googleapis.com/auth/calendar.events';

    private const ESCOPOS = 'openid email '.self::ESCOPO_AGENDA;

    public function configurado(): bool
    {
        return (bool) (config('services.google.client_id') && config('services.google.client_secret'));
    }

    public function urlAutorizacao(string $state): string
    {
        return self::AUTH.'?'.http_build_query([
            'client_id' => config('services.google.client_id'),
            'redirect_uri' => config('services.google.redirect'),
            'response_type' => 'code',
            'scope' => self::ESCOPOS,
            'access_type' => 'offline', // queremos refresh_token para agir sem o admin estar logado
            'prompt' => 'consent',
            'include_granted_scopes' => 'true',
            'state' => $state,          // valor aleatório conferido na volta (contra CSRF no OAuth)
        ]);
    }

    /**
     * Troca o "code" do callback por tokens.
     * Retorna ['refresh' => ..., 'acesso' => ..., 'email' => ..., 'agenda' => bool].
     * "agenda" diz se a pessoa marcou a permissão da agenda na tela do Google
     * (o Google deixa desmarcar cada permissão; sem ela, todo envio dá 403).
     */
    public function trocarCodigo(string $code): array
    {
        $resp = $this->http()->asForm()->post(self::TOKEN, [
            'code' => $code,
            'client_id' => config('services.google.client_id'),
            'client_secret' => config('services.google.client_secret'),
            'redirect_uri' => config('services.google.redirect'),
            'grant_type' => 'authorization_code',
        ]);
        if (! $resp->ok() || ! $resp->json('refresh_token')) {
            // Só o código e a descrição do erro do Google vão para o log (nunca tokens).
            throw new RuntimeException(sprintf(
                'Google não devolveu refresh_token (HTTP %d, erro: %s, %s; escopos: %s).',
                $resp->status(), $resp->json('error') ?? '-', $resp->json('error_description') ?? '-', $resp->json('scope') ?? '-',
            ));
        }

        // O id_token é um JWT; o e-mail fica no "payload" (2ª parte). Ele veio direto do
        // Google numa conexão HTTPS que nós abrimos, então não precisamos validar a assinatura aqui.
        $email = null;
        if ($jwt = $resp->json('id_token')) {
            $payload = json_decode(base64_decode(strtr(explode('.', $jwt)[1] ?? '', '-_', '+/')), true);
            $email = $payload['email'] ?? null;
        }

        return [
            'refresh' => $resp->json('refresh_token'),
            'acesso' => $resp->json('access_token'),
            'email' => $email,
            'agenda' => in_array(self::ESCOPO_AGENDA, explode(' ', (string) $resp->json('scope')), true),
        ];
    }

    public function revogar(IntegracaoGoogle $i): void
    {
        $this->revogarToken($i->RefreshToken);
        Cache::forget($this->chaveCache($i));
    }

    /** Desfaz a autorização no Google (assim, na próxima tentativa, ele pergunta tudo de novo). */
    public function revogarToken(string $token): void
    {
        $this->http()->asForm()->post(self::REVOKE, ['token' => $token]);
    }

    /** Guarda o access token recém-recebido, no lugar de um antigo que ainda esteja no cache. */
    public function guardarAcesso(IntegracaoGoogle $i, ?string $acesso): void
    {
        if ($acesso) {
            Cache::put($this->chaveCache($i), Crypt::encryptString($acesso), now()->addMinutes(50));
        } else {
            Cache::forget($this->chaveCache($i));
        }
    }

    /**
     * Primeira sincronização, logo depois de conectar: manda os próximos atendimentos
     * para a agenda recém-conectada. As requisições vão em paralelo (5 por vez):
     * uma a uma, 60 atendimentos passariam do limite de 30 s de uma requisição PHP.
     * Se o Google pedir para ir mais devagar (403 rateLimitExceeded ou 429), espera
     * um pouco e tenta de novo, como a documentação dele recomenda.
     * Retorna quantos foram enviados com sucesso.
     */
    public function enviarFuturos(IntegracaoGoogle $i, int $limite = 60): int
    {
        $atendimentos = Atendimento::with('tipo', 'paciente')
            ->where('DataHora', '>=', now()->startOfDay())->where('Status', 'Agendado')
            ->orderBy('DataHora')->limit($limite)->get();
        if ($atendimentos->isEmpty()) {
            return 0;
        }

        try {
            $token = $this->accessToken($i);
        } catch (\Throwable $e) {
            report($e);

            return 0;
        }

        $url = self::API.rawurlencode($i->CalendarId).'/events';
        $enviar = fn (Collection $lote, string $metodo) => Http::pool(fn (Pool $pool) => $lote->map(
            fn (Atendimento $a) => $pool->as((string) $a->Codigo)->timeout(8)->acceptJson()->withToken($token)
                ->{$metodo}($metodo === 'post' ? $url : $url.'/'.$this->idEvento($a), $this->evento($a, $this->idEvento($a))),
        )->all());

        $resposta = fn (array $resps, Atendimento $a) => ($r = $resps[(string) $a->Codigo] ?? null) instanceof Response ? $r : null;
        $devagar = fn (?Response $r) => $r && ($r->status() === 429
            || ($r->status() === 403 && in_array($r->json('error.errors.0.reason'), ['rateLimitExceeded', 'userRateLimitExceeded'], true)));

        $enviados = 0;
        $falha = null;
        $inicio = microtime(true);
        foreach ($atendimentos->chunk(5) as $lote) {
            for ($tentativa = 0; $lote->isNotEmpty(); $tentativa++) {
                $resps = $enviar($lote, 'post');
                // 409 = o evento já existe (ou está na lixeira): atualiza com PUT
                $repetidos = $lote->filter(fn (Atendimento $a) => $resposta($resps, $a)?->status() === 409);
                if ($repetidos->isNotEmpty()) {
                    $resps = array_replace($resps, $enviar($repetidos, 'put'));
                }

                $esperar = collect();
                foreach ($lote as $a) {
                    $r = $resposta($resps, $a);
                    if ($r?->successful()) {
                        $enviados++;
                        if ($a->GoogleEventId !== $this->idEvento($a)) {
                            $a->GoogleEventId = $this->idEvento($a);
                            $a->saveQuietly();
                        }
                    } elseif ($devagar($r) && $tentativa < 3 && microtime(true) - $inicio < 20) { // sem estourar os 30 s da requisição
                        $esperar->push($a);
                    } else {
                        $falha ??= $r ? $r->status().' '.mb_substr($r->body(), 0, 300) : 'sem resposta do Google';
                    }
                }

                $lote = $esperar;
                if ($lote->isNotEmpty()) {
                    usleep((2 ** $tentativa) * 500_000); // 0,5 s, 1 s, 2 s
                }
            }
        }

        if ($falha !== null) {
            Log::warning('Google Agenda: atendimentos não enviados ao conectar.', [
                'enviados' => $enviados, 'total' => $atendimentos->count(), 'exemplo' => $falha,
            ]);
        }

        return $enviados;
    }

    /** Id previsível do evento, para não precisar guardar um id por agenda. */
    private function idEvento(Atendimento $a): string
    {
        return 'prodente'.str_pad((string) $a->Codigo, 8, '0', STR_PAD_LEFT);
    }

    /** Cria, atualiza ou remove o evento deste atendimento em todas as agendas conectadas. */
    public function sincronizar(Atendimento $a, bool $excluido = false): void
    {
        if (! $this->configurado()) {
            return;
        }
        $a->loadMissing('tipo', 'paciente');
        $idEvento = $this->idEvento($a);
        $enviou = false;

        foreach (IntegracaoGoogle::all() as $integracao) {
            try {
                $url = self::API.rawurlencode($integracao->CalendarId).'/events';
                $req = $this->http()->withToken($this->accessToken($integracao));

                if ($excluido || $a->Status === 'Cancelado') {
                    $req->delete("{$url}/{$idEvento}"); // 404/410 = já não existia: tudo bem

                    continue;
                }

                $evento = $this->evento($a, $idEvento);
                $resp = $req->post($url, $evento);
                if ($resp->status() === 409) { // já existe (ou está na lixeira): atualiza
                    $resp = $req->put("{$url}/{$idEvento}", $evento);
                }
                $resp->throw();
                $enviou = true;
            } catch (\Throwable $e) {
                // A agenda do Google é um "extra": se falhar, o atendimento continua salvo.
                report($e);
            }
        }

        // Só marca como "na agenda Google" se o Google aceitou de fato.
        if (! $excluido && $enviou && $a->GoogleEventId !== $idEvento) {
            $a->GoogleEventId = $idEvento;
            $a->saveQuietly();
        }
    }

    /**
     * Monta o evento. Minimização de dados (LGPD): só o primeiro nome e o tipo.
     * Nada de CPF, telefone ou informações de saúde na agenda do Google.
     */
    private function evento(Atendimento $a, string $id): array
    {
        $primeiroNome = strtok($a->paciente->Nome, ' ');
        $cores = ['Agendado' => '7', 'Concluido' => '10', 'Faltou' => '11'];

        return [
            'id' => $id,
            'summary' => "{$primeiroNome} · {$a->tipo->NomeTipo}",
            'description' => "Atendimento #{$a->Codigo} — Prodente\nStatus: {$a->Status}",
            'start' => ['dateTime' => $a->DataHora->format('Y-m-d\TH:i:s'), 'timeZone' => 'America/Sao_Paulo'],
            'end' => ['dateTime' => $a->fim()->format('Y-m-d\TH:i:s'), 'timeZone' => 'America/Sao_Paulo'],
            'colorId' => $cores[$a->Status] ?? '7',
            'status' => 'confirmed',
            'reminders' => ['useDefault' => true],
        ];
    }

    /** Access token dura ~1 h: guardamos em cache (criptografado) por 50 min. */
    private function accessToken(IntegracaoGoogle $i): string
    {
        $cifrado = Cache::remember($this->chaveCache($i), now()->addMinutes(50), function () use ($i) {
            $resp = $this->http()->asForm()->post(self::TOKEN, [
                'client_id' => config('services.google.client_id'),
                'client_secret' => config('services.google.client_secret'),
                'refresh_token' => $i->RefreshToken,
                'grant_type' => 'refresh_token',
            ])->throw();

            return Crypt::encryptString($resp->json('access_token'));
        });

        return Crypt::decryptString($cifrado);
    }

    private function chaveCache(IntegracaoGoogle $i): string
    {
        return 'google-token-'.$i->CodUsuario;
    }

    private function http(): PendingRequest
    {
        return Http::timeout(8)->withoutRedirecting()->acceptJson();
    }
}
