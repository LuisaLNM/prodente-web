<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Cabeçalhos de segurança em TODAS as respostas.
 *
 * O backend só devolve JSON (as telas estão no projeto frontend, que tem a
 * própria CSP no frontend/vercel.json). Por isso a CSP aqui é a mais fechada
 * possível: nada pode ser carregado nem executado a partir de uma resposta da API.
 *
 * - Content-Security-Policy (CSP): default-src 'none' bloqueia tudo.
 * - Strict-Transport-Security (HSTS): o navegador passa a usar só HTTPS
 *   neste site (protege contra MitM / ARP spoofing em Wi-Fi público).
 * - X-Content-Type-Options: impede o navegador de "adivinhar" o tipo do arquivo.
 * - Referrer-Policy: não vaza o endereço completo da página para outros sites.
 * - Permissions-Policy: desliga câmera, microfone, geolocalização etc.
 * - frame-ancestors 'none' / X-Frame-Options: ninguém coloca o site num iframe
 *   (clickjacking).
 */
class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $csp = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

        $headers = [
            'Content-Security-Policy' => $csp,
            'X-Content-Type-Options' => 'nosniff',
            'X-Frame-Options' => 'DENY',
            'Referrer-Policy' => 'strict-origin-when-cross-origin',
            'Permissions-Policy' => 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
            'Cross-Origin-Opener-Policy' => 'same-origin',
        ];
        if ($request->isSecure()) {
            $headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
        }
        // Respostas da API e do painel nunca ficam em cache (dados de pacientes).
        if ($request->is('api/*')) {
            $headers['Cache-Control'] = 'no-store, private';
        }

        foreach ($headers as $nome => $valor) {
            $response->headers->set($nome, $valor);
        }
        $response->headers->remove('X-Powered-By'); // não anuncia a versão do PHP
        header_remove('X-Powered-By');               // (o próprio PHP também acrescenta esse cabeçalho)

        return $response;
    }
}
