<?php

namespace App\Http\Controllers;

use App\Http\Resources\UsuarioResource;
use App\Models\LogAuditoria;
use App\Models\Usuario;
use App\Support\Turnstile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/**
 * Login / logout da equipe.
 *
 * Proteções:
 *  - Rate limit (5 tentativas/min por login+IP) definido na rota.
 *  - Bloqueio da conta por 15 min depois de 5 senhas erradas seguidas.
 *  - Mensagem genérica: nunca dizemos se o erro foi no usuário ou na senha (anti-enumeração).
 *  - Mesmo tempo de resposta para usuário inexistente (fazemos um hash "de mentira").
 *  - Turnstile contra robôs.
 *  - Nova sessão a cada login (contra "session fixation").
 */
class AuthController extends Controller
{
    private const MAX_TENTATIVAS = 5;

    private const BLOQUEIO_MIN = 15;

    public function login(Request $request): JsonResponse
    {
        // O login só funciona vindo do próprio site (o Sanctum abre a sessão para o domínio do site).
        // Scripts externos (curl, robôs) recebem 400 em vez de um erro interno.
        if (! $request->hasSession()) {
            return response()->json(['message' => 'Faça login pelo site.'], 400);
        }

        $dados = $request->validate([
            'login' => ['required', 'string', 'max:40'],
            'senha' => ['required', 'string', 'max:200'],
            'turnstile' => ['nullable', 'string', 'max:2048'],
        ]);

        if (! Turnstile::valido($dados['turnstile'] ?? null, $request->ip())) {
            throw ValidationException::withMessages(['login' => 'Não foi possível confirmar que você não é um robô. Recarregue a página.']);
        }

        $usuario = Usuario::where('Login', mb_strtolower(trim($dados['login'])))->first();
        $falha = fn () => ValidationException::withMessages(['login' => 'Usuário ou senha inválidos.']);

        if (! $usuario) {
            Hash::make($dados['senha']); // gasta o mesmo tempo de um login real
            LogAuditoria::registrar('login_falhou');
            throw $falha();
        }

        if ($usuario->BloqueadoAte?->isFuture()) {
            LogAuditoria::registrar('login_bloqueado', 'usuario', (string) $usuario->Codigo, $usuario->Codigo);
            throw ValidationException::withMessages(['login' => 'Muitas tentativas. Aguarde alguns minutos e tente de novo.']);
        }

        if (! Hash::check($dados['senha'], $usuario->Senha) || ! $usuario->Ativo) {
            $usuario->TentativasFalhas++;
            if ($usuario->TentativasFalhas >= self::MAX_TENTATIVAS) {
                $usuario->BloqueadoAte = now()->addMinutes(self::BLOQUEIO_MIN);
                $usuario->TentativasFalhas = 0;
            }
            $usuario->save();
            LogAuditoria::registrar('login_falhou', 'usuario', (string) $usuario->Codigo, $usuario->Codigo);
            throw $falha();
        }

        // Se o algoritmo/custo do hash mudou (ex.: bcrypt -> argon2id), atualiza a senha guardada.
        if (Hash::needsRehash($usuario->Senha)) {
            $usuario->Senha = $dados['senha'];
        }
        $usuario->TentativasFalhas = 0;
        $usuario->BloqueadoAte = null;
        $usuario->UltimoLogin = now();
        $usuario->save();

        Auth::guard('web')->login($usuario);
        $request->session()->regenerate();
        LogAuditoria::registrar('login', 'usuario', (string) $usuario->Codigo);

        return response()->json(['usuario' => $this->perfil($usuario)]);
    }

    public function logout(Request $request): JsonResponse
    {
        LogAuditoria::registrar('logout', 'usuario', (string) $request->user()?->Codigo);
        Auth::guard('web')->logout();
        $request->session()->invalidate();      // apaga a sessão no servidor
        $request->session()->regenerateToken(); // novo token CSRF

        return response()->json(['ok' => true]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['usuario' => $this->perfil($request->user())]);
    }

    private function perfil(Usuario $u): array
    {
        return (new UsuarioResource($u->load('google')))->resolve() + ['admin' => $u->isAdmin()];
    }
}
