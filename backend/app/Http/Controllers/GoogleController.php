<?php

namespace App\Http\Controllers;

use App\Models\IntegracaoGoogle;
use App\Models\LogAuditoria;
use App\Services\GoogleCalendar;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/** Conectar / desconectar a agenda Google do admin logado. */
class GoogleController extends Controller
{
    public function __construct(private GoogleCalendar $google) {}

    /** GET /api/google */
    public function status(Request $request): JsonResponse
    {
        $i = $request->user()->google;

        return response()->json([
            'configurado' => $this->google->configurado(),
            'conectado' => $i !== null,
            'email' => $i?->EmailGoogle,
            'conectadoEm' => $i?->ConectadoEm?->format('Y-m-d\TH:i'),
        ]);
    }

    /** GET /google/conectar  (abre no navegador; redireciona para o Google) */
    public function conectar(Request $request): RedirectResponse
    {
        abort_unless($this->google->configurado(), 503, 'Integração com o Google não configurada.');
        $state = Str::random(40);
        $request->session()->put('google_state', $state);

        return redirect()->away($this->google->urlAutorizacao($state));
    }

    /** GET /google/callback?code=...&state=...  (o Google manda o admin de volta para cá) */
    public function callback(Request $request): RedirectResponse
    {
        $esperado = $request->session()->pull('google_state');
        if (! $esperado || ! hash_equals($esperado, (string) $request->query('state'))) {
            return redirect()->away(config('app.frontend_url').'/painel/integracoes?google=erro');
        }
        if (! $request->filled('code')) {
            return redirect()->away(config('app.frontend_url').'/painel/integracoes?google=cancelado');
        }

        try {
            $tokens = $this->google->trocarCodigo((string) $request->query('code'));
        } catch (\Throwable $e) {
            report($e);

            return redirect()->away(config('app.frontend_url').'/painel/integracoes?google=erro');
        }

        // A pessoa entrou, mas desmarcou a permissão da agenda na tela do Google:
        // não adianta conectar (todo envio daria 403). Desfaz e explica o que marcar.
        if (! $tokens['agenda']) {
            try {
                $this->google->revogarToken($tokens['refresh']);
            } catch (\Throwable $e) {
                report($e);
            }

            return redirect()->away(config('app.frontend_url').'/painel/integracoes?google=sem-permissao');
        }

        $integracao = IntegracaoGoogle::updateOrCreate(
            ['CodUsuario' => $request->user()->Codigo],
            ['RefreshToken' => $tokens['refresh'], 'EmailGoogle' => $tokens['email'], 'CalendarId' => 'primary'],
        );
        $this->google->guardarAcesso($integracao, $tokens['acesso']);
        LogAuditoria::registrar('google_conectou', 'usuario', (string) $request->user()->Codigo);

        // Envia para a agenda os atendimentos futuros já marcados (em paralelo, ver enviarFuturos).
        $enviados = $this->google->enviarFuturos($integracao);

        return redirect()->away(config('app.frontend_url').'/painel/integracoes?google=ok&enviados='.$enviados);
    }

    /** DELETE /api/google */
    public function desconectar(Request $request): JsonResponse
    {
        if ($i = $request->user()->google) {
            try {
                $this->google->revogar($i);
            } catch (\Throwable $e) {
                report($e);
            }
            $i->delete();
            LogAuditoria::registrar('google_desconectou', 'usuario', (string) $request->user()->Codigo);
        }

        return response()->json(['ok' => true]);
    }
}
