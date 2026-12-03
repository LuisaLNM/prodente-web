<?php

use App\Http\Controllers\AtendimentoController;
use App\Http\Controllers\AuditoriaController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GoogleController;
use App\Http\Controllers\PacienteController;
use App\Http\Controllers\PublicoController;
use App\Http\Controllers\TipoAtendimentoController;
use App\Http\Controllers\UsuarioController;
use App\Http\Middleware\UsuarioAtivo;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API JSON do Prodente (todas as URLs começam com /api)
|--------------------------------------------------------------------------
| O React chama estas rotas por AJAX (axios) e recebe JSON.
| "throttle:x" = limite de requisições; "auth:sanctum" = precisa estar logado;
| "can:admin" = precisa ter perfil Admin.
*/

// ---- Site público (sem login) ----
Route::prefix('publico')->middleware('throttle:publico')->group(function () {
    Route::get('tipos', [PublicoController::class, 'tipos']);
    Route::get('calendario', [PublicoController::class, 'calendario']);
    Route::get('horarios', [PublicoController::class, 'horarios']);
    Route::post('agendamentos', [PublicoController::class, 'agendar'])->middleware('throttle:agendar');
});

// ---- Login ----
Route::post('login', [AuthController::class, 'login'])->middleware('throttle:login');

// ---- Painel da clínica (precisa de login) ----
Route::middleware(['auth:sanctum', UsuarioAtivo::class, 'throttle:api'])->group(function () {
    Route::post('logout', [AuthController::class, 'logout']);
    Route::get('me', [AuthController::class, 'me']);
    Route::get('dashboard', DashboardController::class);

    Route::apiResource('pacientes', PacienteController::class);
    Route::apiResource('atendimentos', AtendimentoController::class);
    Route::get('agenda/horarios', [AtendimentoController::class, 'horarios']);
    Route::apiResource('tipos', TipoAtendimentoController::class)->except('show');

    // Só Admin:
    Route::middleware('can:admin')->group(function () {
        Route::apiResource('usuarios', UsuarioController::class)->except('show');
        Route::get('auditoria', AuditoriaController::class);
        Route::get('google', [GoogleController::class, 'status']);
        Route::delete('google', [GoogleController::class, 'desconectar']);
    });
});

// Qualquer outra URL /api/... responde 404 em JSON (sem revelar detalhes).
Route::fallback(fn () => response()->json(['message' => 'Não encontrado.'], 404));
