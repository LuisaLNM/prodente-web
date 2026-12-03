<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Confere a cada requisição se o usuário logado continua ativo.
 *
 * Sem isto, quem já estava logado continuaria usando o painel depois que o
 * Admin desativasse a conta (a sessão antiga continuaria válida).
 */
class UsuarioAtivo
{
    public function handle(Request $request, Closure $next): Response
    {
        $usuario = $request->user();

        if ($usuario && ! $usuario->Ativo) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return $request->expectsJson() || $request->is('api/*')
                ? response()->json(['message' => 'Seu acesso foi desativado. Fale com o administrador.'], 401)
                : redirect()->away(config('app.frontend_url').'/painel/login');
        }

        return $next($request);
    }
}
