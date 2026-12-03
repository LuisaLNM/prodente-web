<?php

namespace App\Support;

use Illuminate\Support\Facades\Http;

/**
 * Proteção contra robôs (Cloudflare Turnstile).
 *
 * O navegador resolve um desafio invisível e recebe um token. O servidor
 * confirma esse token com a Cloudflare. Sem token válido, o login e o
 * agendamento público são recusados.
 *
 * Contra SSRF: a URL é fixa no código; nada vindo do usuário vira endereço.
 */
class Turnstile
{
    private const URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

    public static function valido(?string $token, ?string $ip): bool
    {
        $segredo = config('services.turnstile.secret');
        if (! $segredo) {
            // Sem chave configurada (ex.: rodando os testes automáticos): não bloqueia.
            return app()->environment(['local', 'testing']);
        }
        if (! $token) {
            return false;
        }

        try {
            $resp = Http::asForm()
                ->timeout(5)
                ->withoutRedirecting()
                ->post(self::URL, ['secret' => $segredo, 'response' => $token, 'remoteip' => $ip]);

            return $resp->ok() && $resp->json('success') === true;
        } catch (\Throwable $e) {
            report($e);

            return false;
        }
    }
}
