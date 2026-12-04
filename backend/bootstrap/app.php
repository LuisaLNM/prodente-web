<?php

use App\Http\Middleware\SecurityHeaders;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Session\TokenMismatchException;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Login por cookie de sessão para o React (Sanctum "SPA authentication"),
        // com verificação de token CSRF em toda requisição que altera dados.
        $middleware->statefulApi();

        // Cabeçalhos de segurança em todas as respostas.
        $middleware->append(SecurityHeaders::class);

        // Na Vercel o HTTPS termina num proxy: confiamos nele para saber que a conexão é segura.
        $middleware->trustProxies(at: '*');

        // Quem não está logado e abre uma página protegida vai para o login do painel.
        $middleware->redirectGuestsTo(fn () => config('app.frontend_url').'/painel/login');
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // Erros "comuns" da API: mensagem curta em português, sem detalhes internos.
        // (O 404 padrão diria "No query results for model [App\Models\Paciente] ...",
        // revelando o nome da classe e o valor procurado.)
        $exceptions->render(function (Throwable $e, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }
            [$status, $mensagem] = match (true) {
                $e instanceof ModelNotFoundException, $e instanceof NotFoundHttpException => [404, 'Não encontrado.'],
                $e instanceof AuthenticationException => [401, 'Faça login para continuar.'],
                $e instanceof AuthorizationException, $e instanceof AccessDeniedHttpException => [403, 'Você não tem permissão para esta ação.'],
                $e instanceof TokenMismatchException, $e instanceof HttpExceptionInterface && $e->getStatusCode() === 419 => [419, 'Sua sessão expirou. Recarregue a página.'],
                $e instanceof ThrottleRequestsException => [429, 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.'],
                default => [null, null],
            };
            if (! $status) {
                return null;
            }
            $resposta = response()->json(['message' => $mensagem], $status);
            if ($e instanceof ThrottleRequestsException) {
                $resposta->headers->add($e->getHeaders()); // Retry-After: quantos segundos esperar
            }

            return $resposta;
        });

        // Os triggers do banco usam SIGNAL SQLSTATE '45000' com mensagens escritas por nós
        // (ex.: "Conflito de horário"). Essas podem ir para a tela, como erro 422.
        $exceptions->render(function (QueryException $e, Request $request) {
            if (($e->errorInfo[0] ?? null) === '45000' && $request->is('api/*')) {
                return response()->json(['message' => $e->errorInfo[2] ?? 'Operação inválida.'], 422);
            }
        });

        // Qualquer outro erro inesperado: resposta genérica + código para achar no log.
        // Nunca devolvemos SQL, caminho de arquivo ou stack trace (vazamento de dados).
        $exceptions->render(function (Throwable $e, Request $request) {
            if (! $request->is('api/*') || config('app.debug')) {
                return null;
            }
            if ($e instanceof ValidationException || $e instanceof AuthenticationException
                || $e instanceof AuthorizationException || $e instanceof HttpExceptionInterface
                || $e instanceof ModelNotFoundException) {
                return null; // o Laravel já gera respostas seguras para esses
            }
            $id = (string) Str::ulid();
            logger()->error("[{$id}] ".$e->getMessage(), ['exception' => $e]);

            return response()->json(['message' => 'Erro interno. Tente novamente.', 'id' => $id], 500);
        });
    })->create();
