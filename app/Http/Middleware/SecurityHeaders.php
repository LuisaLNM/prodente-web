<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Vite;
use Symfony\Component\HttpFoundation\Response;

/**
 * Cabeçalhos de segurança em TODAS as respostas.
 *
 * - Content-Security-Policy (CSP): lista de onde o navegador pode carregar
 *   scripts, estilos, imagens e conexões. Um script injetado por XSS que não
 *   tenha o "nonce" (número aleatório gerado a cada página) não executa.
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
        // Gera o nonce antes de renderizar a página: o @vite do Blade usa o mesmo valor.
        $nonce = Vite::useCspNonce();

        $response = $next($request);

        $dev = app()->environment('local');
        $vite = $dev ? ' http://localhost:5173 http://127.0.0.1:5173' : '';
        $viteWs = $dev ? ' ws://localhost:5173 ws://127.0.0.1:5173' : '';

        $csp = implode('; ', [
            "default-src 'self'",
            "script-src 'self' 'nonce-{$nonce}' https://challenges.cloudflare.com{$vite}",
            "style-src 'self' 'unsafe-inline'{$vite}",
            "img-src 'self' data: blob:{$vite}",
            "font-src 'self' data:{$vite}",
            "media-src 'self'",
            "connect-src 'self'{$vite}{$viteWs}",
            'frame-src https://challenges.cloudflare.com',
            "worker-src 'self' blob:", // o Turnstile usa um worker interno
            "frame-ancestors 'none'",
            "form-action 'self' https://accounts.google.com",
            "base-uri 'self'",
            "object-src 'none'",
        ]);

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

        return $response;
    }
}
