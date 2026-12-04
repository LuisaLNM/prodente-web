<?php

namespace App\Http\Controllers;

use App\Http\Requests\AtendimentoRequest;
use App\Http\Resources\AtendimentoResource;
use App\Models\Atendimento;
use App\Models\LogAuditoria;
use App\Models\Paciente;
use App\Models\TipoAtendimento;
use App\Services\Agenda;
use App\Services\GoogleCalendar;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** CRUD de atendimentos (a agenda da clínica). */
class AtendimentoController extends Controller
{
    public function __construct(private Agenda $agenda, private GoogleCalendar $google) {}

    /** GET /api/atendimentos?de=2026-12-01&ate=2026-12-07&status=Agendado&paciente=<uuid>&pendentes=1 */
    public function index(Request $request)
    {
        $v = $request->validate([
            'de' => ['nullable', 'date_format:Y-m-d'],
            'ate' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:de'],
            'status' => ['nullable', Rule::in(Atendimento::STATUS)],
            'paciente' => ['nullable', 'uuid'],
            'tipo' => ['nullable', 'integer'],
            'busca' => ['nullable', 'string', 'max:100'],
            'pendentes' => ['nullable', 'boolean'],
            'ordem' => ['nullable', Rule::in(['asc', 'desc'])], // lista fechada: nada do usuário vai cru para o ORDER BY
            'por_pagina' => ['nullable', 'integer', 'min:1', 'max:300'],
        ]);

        $q = Atendimento::query()->with(['tipo', 'paciente:CPF,Uuid,Nome,Telefone', 'usuario:Codigo,Nome'])
            ->when($v['de'] ?? null, fn ($q, $d) => $q->where('DataHora', '>=', $d.' 00:00:00'))
            ->when($v['ate'] ?? null, fn ($q, $d) => $q->where('DataHora', '<=', $d.' 23:59:59'))
            ->when($v['status'] ?? null, fn ($q, $s) => $q->where('Status', $s))
            ->when($v['tipo'] ?? null, fn ($q, $t) => $q->where('CodTipo', $t))
            ->when($v['paciente'] ?? null, fn ($q, $u) => $q->whereHas('paciente', fn ($p) => $p->where('Uuid', $u)))
            ->when($v['busca'] ?? null, fn ($q, $b) => $q->whereHas('paciente', fn ($p) => $p->where('Nome', 'like', '%'.addcslashes($b, '%_\\').'%')))
            ->when($request->boolean('pendentes'), fn ($q) => $q->where('Status', 'Concluido')->whereNull('Valor'))
            ->orderBy('DataHora', $v['ordem'] ?? 'asc');

        return AtendimentoResource::collection($q->paginate($v['por_pagina'] ?? 50));
    }

    public function store(AtendimentoRequest $request): JsonResponse
    {
        $v = $request->validated();
        $tipo = TipoAtendimento::findOrFail($v['tipo']);
        $inicio = Carbon::parse("{$v['data']} {$v['hora']}");
        $this->exigirHorarioPassado($v['status'] ?? 'Agendado', $inicio);

        $a = Cache::lock('agenda', 10)->block(5, function () use ($v, $tipo, $inicio, $request) {
            // A equipe pode lançar atendimento retroativo (ex.: esqueceu de registrar ontem).
            if (! $this->agenda->cabe($inicio, $tipo->Duracao, null, true)) {
                throw ValidationException::withMessages(['hora' => 'Horário indisponível: fora do expediente ou ocupado.']);
            }

            $a = new Atendimento([
                'DataHora' => $inicio, 'CodTipo' => $tipo->Codigo, 'Status' => $v['status'] ?? 'Agendado',
                'Valor' => $v['valor'] ?? null, 'MetodoPagamento' => $v['metodoPagamento'] ?? null,
                'Observacoes' => $v['observacoes'] ?? null,
            ]);
            // Campos definidos pelo servidor, nunca pelo formulário:
            $a->CPFpaciente = Paciente::where('Uuid', $v['paciente'])->value('CPF');
            $a->CodUsuario = $request->user()->Codigo;
            $a->Origem = 'Clinica';
            $a->save();

            return $a;
        });

        LogAuditoria::registrar('criou', 'atendimento', (string) $a->Codigo);
        $this->google->sincronizar($a);

        return (new AtendimentoResource($a->load('tipo', 'paciente', 'usuario')))->response()->setStatusCode(201);
    }

    public function show(Atendimento $atendimento)
    {
        return new AtendimentoResource($atendimento->load('tipo', 'paciente', 'usuario'));
    }

    public function update(AtendimentoRequest $request, Atendimento $atendimento)
    {
        $v = $request->validated();

        Cache::lock('agenda', 10)->block(5, function () use ($v, $atendimento) {
            $tipo = TipoAtendimento::findOrFail($v['tipo'] ?? $atendimento->CodTipo);
            $inicio = isset($v['data']) || isset($v['hora'])
                ? Carbon::parse(($v['data'] ?? $atendimento->DataHora->format('Y-m-d')).' '.($v['hora'] ?? $atendimento->DataHora->format('H:i')))
                : $atendimento->DataHora;

            $mudouHorario = ! $inicio->equalTo($atendimento->DataHora) || $tipo->Codigo !== $atendimento->CodTipo;
            $voltouAValer = $atendimento->Status === 'Cancelado' && ($v['status'] ?? 'Cancelado') !== 'Cancelado';
            if (isset($v['status']) || $mudouHorario) {
                $this->exigirHorarioPassado($v['status'] ?? $atendimento->Status, $inicio);
            }
            if (($mudouHorario || $voltouAValer) && ($v['status'] ?? $atendimento->Status) !== 'Cancelado'
                && ! $this->agenda->cabe($inicio, $tipo->Duracao, $atendimento->Codigo, true)) {
                throw ValidationException::withMessages(['hora' => 'Horário indisponível: fora do expediente ou ocupado.']);
            }

            $atendimento->fill(array_filter([
                'DataHora' => $inicio, 'CodTipo' => $tipo->Codigo, 'Status' => $v['status'] ?? null,
            ]));
            foreach (['valor' => 'Valor', 'metodoPagamento' => 'MetodoPagamento', 'observacoes' => 'Observacoes'] as $campo => $coluna) {
                if (array_key_exists($campo, $v)) {
                    $atendimento->{$coluna} = $v[$campo];
                }
            }
            $atendimento->save();
        });

        LogAuditoria::registrar('alterou', 'atendimento', (string) $atendimento->Codigo);
        $this->google->sincronizar($atendimento->refresh());

        return new AtendimentoResource($atendimento->load('tipo', 'paciente', 'usuario'));
    }

    public function destroy(Atendimento $atendimento): JsonResponse
    {
        Gate::authorize('admin');
        $this->google->sincronizar($atendimento, excluido: true);
        $atendimento->delete();
        LogAuditoria::registrar('excluiu', 'atendimento', (string) $atendimento->Codigo);

        return response()->json(null, 204);
    }

    /** "Concluído" e "Faltou" só fazem sentido depois que chegou a hora do atendimento. */
    private function exigirHorarioPassado(string $status, Carbon $inicio): void
    {
        if (in_array($status, ['Concluido', 'Faltou'], true) && $inicio->isFuture()) {
            throw ValidationException::withMessages([
                'status' => 'Só dá para marcar "Concluído" ou "Faltou" depois do horário do atendimento.',
            ]);
        }
    }

    /** GET /api/agenda/horarios?tipo=2&data=2026-12-03&ignorar=15  (painel: permite remarcar) */
    public function horarios(Request $request): JsonResponse
    {
        $v = $request->validate([
            'tipo' => ['required', 'integer', 'exists:tipo_atendimento,Codigo'],
            'data' => ['required', 'date_format:Y-m-d'],
            'ignorar' => ['nullable', 'integer'],
        ]);
        $data = Carbon::parse($v['data'])->startOfDay();
        $duracao = TipoAtendimento::findOrFail($v['tipo'])->Duracao;
        $livres = $this->agenda->horariosLivres($data, $duracao, $v['ignorar'] ?? null, true);

        return response()->json(['horarios' => array_map([Agenda::class, 'hm'], $livres)]);
    }
}
