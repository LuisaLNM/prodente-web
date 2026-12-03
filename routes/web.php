<?php

use App\Http\Controllers\GoogleController;
use Illuminate\Support\Facades\Route;

// OAuth do Google: precisam ser páginas "de verdade" (o navegador sai do site e volta).
Route::middleware(['auth', 'can:admin'])->group(function () {
    Route::get('google/conectar', [GoogleController::class, 'conectar']);
    Route::get('google/callback', [GoogleController::class, 'callback']);
});

// Todo o resto é o React (Single Page Application): o mesmo HTML carrega o app,
// e o React Router decide qual tela mostrar pela URL.
Route::view('/{caminho?}', 'app')->where('caminho', '^(?!api/|google/|up$|build/).*$');
