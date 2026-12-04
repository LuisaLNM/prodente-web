<?php

use App\Http\Controllers\GoogleController;
use App\Http\Middleware\UsuarioAtivo;
use Illuminate\Support\Facades\Route;

// OAuth do Google: precisam ser páginas "de verdade" (o navegador sai do site e volta).
Route::middleware(['auth', UsuarioAtivo::class, 'can:admin'])->group(function () {
    Route::get('google/conectar', [GoogleController::class, 'conectar']);
    Route::get('google/callback', [GoogleController::class, 'callback']);
});

// O backend é só API: as telas ficam no projeto ../frontend (React).
// Quem abrir o endereço do backend direto recebe só uma identificação em JSON.
Route::get('/', fn () => response()->json(['servico' => 'API Prodente', 'docs' => '/docs/API.md']));
