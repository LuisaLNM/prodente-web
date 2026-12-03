<?php

namespace App\Http\Controllers;

use App\Models\LogAuditoria;
use Illuminate\Http\JsonResponse;

/** Últimos registros de auditoria (só Admin). */
class AuditoriaController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $logs = LogAuditoria::with('usuario:Codigo,Nome')->orderByDesc('Codigo')->limit(200)->get();

        return response()->json(['data' => $logs->map(fn ($l) => [
            'id' => $l->Codigo,
            'quando' => $l->Quando?->format('Y-m-d\TH:i:s'),
            'usuario' => $l->usuario?->Nome,
            'acao' => $l->Acao,
            'entidade' => $l->Entidade,
            'registro' => $l->Registro,
        ])]);
    }
}
