<?php

namespace App\Http\Controllers;

use App\Http\Requests\TipoAtendimentoRequest;
use App\Http\Resources\TipoAtendimentoResource;
use App\Models\LogAuditoria;
use App\Models\TipoAtendimento;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

/** CRUD dos tipos de atendimento. Leitura: toda a equipe. Escrita: só Admin (ver TipoAtendimentoRequest). */
class TipoAtendimentoController extends Controller
{
    public function index()
    {
        return TipoAtendimentoResource::collection(TipoAtendimento::withCount('atendimentos')->orderBy('Codigo')->get());
    }

    public function store(TipoAtendimentoRequest $request): JsonResponse
    {
        $tipo = TipoAtendimento::create($request->dados());
        LogAuditoria::registrar('criou', 'tipo_atendimento', (string) $tipo->Codigo);

        return (new TipoAtendimentoResource($tipo))->response()->setStatusCode(201);
    }

    public function update(TipoAtendimentoRequest $request, TipoAtendimento $tipo)
    {
        $tipo->update($request->dados());
        LogAuditoria::registrar('alterou', 'tipo_atendimento', (string) $tipo->Codigo);

        return new TipoAtendimentoResource($tipo);
    }

    public function destroy(TipoAtendimento $tipo): JsonResponse
    {
        Gate::authorize('admin');
        if ($tipo->atendimentos()->exists()) {
            return response()->json(['message' => 'Este tipo já foi usado em atendimentos. Desative-o em vez de excluir.'], 409);
        }
        $tipo->delete();
        LogAuditoria::registrar('excluiu', 'tipo_atendimento', (string) $tipo->Codigo);

        return response()->json(null, 204);
    }
}
