<?php

namespace App\Services;

use App\Models\Atendimento;
use App\Models\IntegracaoGoogle;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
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
    private const ESCOPOS = 'openid email https://www.googleapis.com/auth/calendar.events';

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

    /** Troca o "code" do callback por tokens. Retorna [refresh_token, email]. */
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
            throw new RuntimeException('Google não devolveu refresh_token.');
        }

        // O id_token é um JWT; o e-mail fica no "payload" (2ª parte). Ele veio direto do
        // Google numa conexão HTTPS que nós abrimos, então não precisamos validar a assinatura aqui.
        $email = null;
        if ($jwt = $resp->json('id_token')) {
            $payload = json_decode(base64_decode(strtr(explode('.', $jwt)[1] ?? '', '-_', '+/')), true);
            $email = $payload['email'] ?? null;
        }

        return [$resp->json('refresh_token'), $email];
    }

    public function revogar(IntegracaoGoogle $i): void
    {
        $this->http()->asForm()->post(self::REVOKE, ['token' => $i->RefreshToken]);
        Cache::forget($this->chaveCache($i));
    }

    /** Cria, atualiza ou remove o evento deste atendimento em todas as agendas conectadas. */
    public function sincronizar(Atendimento $a, bool $excluido = false): void
    {
        if (! $this->configurado()) {
            return;
        }
        $a->loadMissing('tipo', 'paciente');
        $idEvento = 'prodente'.str_pad((string) $a->Codigo, 8, '0', STR_PAD_LEFT); // id previsível, sem guardar um por agenda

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
            } catch (\Throwable $e) {
                // A agenda do Google é um "extra": se falhar, o atendimento continua salvo.
                report($e);
            }
        }

        if (! $excluido && $a->GoogleEventId !== $idEvento) {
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
