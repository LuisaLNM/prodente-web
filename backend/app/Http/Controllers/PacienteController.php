<?php

namespace App\Http\Controllers;

use App\Http\Requests\PacienteRequest;
use App\Http\Resources\PacienteResource;
use App\Models\Endereco;
use App\Models\LogAuditoria;
use App\Models\Paciente;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * CRUD de pacientes: listar, ver, inserir, editar, excluir.
 * As rotas usam o Uuid do paciente ({paciente} = Uuid), nunca o CPF.
 */
class PacienteController extends Controller
{
    /** GET /api/pacientes?busca=maria&page=2 */
    public function index(Request $request)
    {
        $v = $request->validate([
            'busca' => ['nullable', 'string', 'max:100'],
            'por_pagina' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $busca = trim($v['busca'] ?? '');
        $digitos = preg_replace('/\D/', '', $busca);

        $pacientes = Paciente::query()
            ->with('endereco:Codigo,Cidade,UF')
            ->withCount('atendimentos')
            ->withMax('atendimentos as ultimo_atendimento', 'DataHora')
            // where(..., 'like', ...) com parâmetro: o Eloquent usa prepared statement (sem SQL Injection).
            ->when($busca !== '', function ($q) use ($busca, $digitos) {
                $q->where(function ($q) use ($busca, $digitos) {
                    $q->where('Nome', 'like', '%'.addcslashes($busca, '%_\\').'%');
                    if (strlen($digitos) >= 3) {
                        $q->orWhere('CPF', 'like', $digitos.'%')->orWhere('Telefone', 'like', '%'.$digitos.'%');
                    }
                });
            })
            ->orderBy('Nome')
            ->paginate($v['por_pagina'] ?? 20);

        return PacienteResource::collection($pacientes);
    }

    public function store(PacienteRequest $request): JsonResponse
    {
        $paciente = DB::transaction(function () use ($request) {
            $endereco = Endereco::create($request->dadosEndereco());
            $paciente = new Paciente($request->dadosPaciente());
            $paciente->CodEndereco = $endereco->Codigo;
            $paciente->save();

            return $paciente;
        });
        LogAuditoria::registrar('criou', 'paciente', $paciente->Uuid);

        return (new PacienteResource($paciente->load('endereco')))->completo()->response()->setStatusCode(201);
    }

    public function show(Paciente $paciente)
    {
        // Ver a ficha (com dados de saúde) fica registrado: LGPD exige saber quem acessou.
        LogAuditoria::registrar('visualizou', 'paciente', $paciente->Uuid);

        $paciente->load([
            'endereco',
            'atendimentos' => fn ($q) => $q->with('tipo', 'usuario')->orderByDesc('DataHora'),
        ])->loadCount('atendimentos');

        return (new PacienteResource($paciente))->completo();
    }

    public function update(PacienteRequest $request, Paciente $paciente)
    {
        DB::transaction(function () use ($request, $paciente) {
            $paciente->fill($request->dadosPaciente())->save();
            if ($paciente->endereco) {
                $paciente->endereco->fill($request->dadosEndereco())->save();
            } else {
                $paciente->CodEndereco = Endereco::create($request->dadosEndereco())->Codigo;
                $paciente->save();
            }
        });
        LogAuditoria::registrar('alterou', 'paciente', $paciente->Uuid);

        return (new PacienteResource($paciente->fresh('endereco')))->completo();
    }

    public function destroy(Paciente $paciente): JsonResponse
    {
        Gate::authorize('admin'); // só o Admin exclui

        if ($paciente->atendimentos()->exists()) {
            return response()->json(['message' => 'Este paciente tem atendimentos no histórico e não pode ser excluído.'], 409);
        }

        DB::transaction(function () use ($paciente) {
            $endereco = $paciente->endereco;
            $paciente->delete();
            if ($endereco && ! $endereco->pacientes()->exists()) {
                $endereco->delete();
            }
        });
        LogAuditoria::registrar('excluiu', 'paciente', $paciente->Uuid);

        return response()->json(null, 204);
    }
}
