<?php

namespace App\Http\Controllers;

use App\Http\Requests\AgendamentoPublicoRequest;
use App\Http\Resources\TipoAtendimentoResource;
use App\Models\Atendimento;
use App\Models\Consentimento;
use App\Models\Endereco;
use App\Models\LogAuditoria;
use App\Models\Paciente;
use App\Models\TipoAtendimento;
use App\Services\Agenda;
use App\Services\GoogleCalendar;
use App\Support\Turnstile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Rotas abertas do site (sem login).
 * Nenhuma delas devolve dado de paciente: só tipos, dias e horários livres.
 */
class PublicoController extends Controller
{
    public function __construct(private Agenda $agenda) {}

    public function tipos()
    {
        return TipoAtendimentoResource::collection(TipoAtendimento::where('Ativo', true)->orderBy('Codigo')->get());
    }

    /** GET /api/publico/calendario?tipo=2&mes=2026-12 */
    public function calendario(Request $request): JsonResponse
    {
        $v = $request->validate([
            'tipo' => ['required', 'integer', Rule::exists('tipo_atendimento', 'Codigo')->where('Ativo', true)],
            'mes' => ['required', 'date_format:Y-m'],
        ]);
        $duracao = TipoAtendimento::findOrFail($v['tipo'])->Duracao;
        [$ano, $mes] = array_map('intval', explode('-', $v['mes']));

        return response()->json([
            'dias' => $this->agenda->mes($ano, $mes, $duracao),
            'proximo' => $this->agenda->proximoLivre($duracao),
            'janelaDias' => Agenda::JANELA_DIAS,
            'expediente' => Agenda::EXPEDIENTE,
        ]);
    }

    /** GET /api/publico/horarios?tipo=2&data=2026-12-03 */
    public function horarios(Request $request): JsonResponse
    {
        $v = $request->validate([
            'tipo' => ['required', 'integer', Rule::exists('tipo_atendimento', 'Codigo')->where('Ativo', true)],
            'data' => ['required', 'date_format:Y-m-d'],
        ]);
        $data = Carbon::parse($v['data'])->startOfDay();
        if ($data->gt(now()->startOfDay()->addDays(Agenda::JANELA_DIAS))) {
            return response()->json(['horarios' => [], 'ocupados' => []]);
        }
        $duracao = TipoAtendimento::findOrFail($v['tipo'])->Duracao;
        $ocupados = $this->agenda->ocupadosNoPeriodo($data, $data)[$data->toDateString()] ?? [];

        return response()->json([
            'horarios' => array_map([Agenda::class, 'hm'], $this->agenda->horariosLivres($data, $duracao)),
            // Só intervalos (início/fim) para desenhar a linha do tempo. Sem nome de paciente.
            'ocupados' => array_map(fn ($o) => [Agenda::hm($o[0]), Agenda::hm($o[1])], $ocupados),
            'expediente' => array_map(fn ($b) => [Agenda::hm($b[0]), Agenda::hm($b[1])], $this->agenda->blocos($data)),
        ]);
    }

    /**
     * POST /api/publico/agendamentos
     *
     * Segurança importante: a resposta é IGUAL se o CPF já existia ou não.
     * Assim ninguém descobre quem é paciente da clínica digitando CPFs (enumeração),
     * e os dados já cadastrados nunca são mostrados nem sobrescritos pelo formulário público.
     */
    public function agendar(AgendamentoPublicoRequest $request, GoogleCalendar $google): JsonResponse
    {
        $v = $request->validated();

        if (! Turnstile::valido($v['turnstile'] ?? null, $request->ip())) {
            throw ValidationException::withMessages(['turnstile' => 'Não foi possível confirmar que você não é um robô.']);
        }

        $tipo = TipoAtendimento::findOrFail($v['tipo']);
        $inicio = Carbon::parse("{$v['data']} {$v['hora']}");

        // Horário que nem existe na grade (domingo, almoço, 08:10, depois das 18h...).
        $grade = $this->agenda->horariosLivres($inicio->copy()->startOfDay(), $tipo->Duracao, null, false, []);
        if (! in_array($inicio->hour * 60 + $inicio->minute, $grade, true)) {
            throw ValidationException::withMessages(['hora' => 'Horário fora do expediente da clínica. Escolha um dos horários da lista.']);
        }

        // Trava para dois visitantes não pegarem o mesmo horário ao mesmo tempo.
        $atendimento = Cache::lock('agenda', 10)->block(5, function () use ($v, $tipo, $inicio, $request) {
            if (! $this->agenda->cabe($inicio, $tipo->Duracao)) {
                throw ValidationException::withMessages(['hora' => 'Esse horário acabou de ser ocupado. Escolha outro.']);
            }

            return DB::transaction(function () use ($v, $tipo, $inicio, $request) {
                $paciente = Paciente::find($v['cpf']);
                $obs = 'Agendado pelo site.';

                if (! $paciente) {
                    $e = $v['endereco'];
                    $endereco = Endereco::create([
                        'Rua' => $e['rua'] ?? null, 'Numero' => $e['numero'] ?? null, 'Bairro' => $e['bairro'],
                        'Cidade' => $e['cidade'], 'UF' => $e['uf'], 'CEP' => $e['cep'] ?? null,
                    ]);
                    $paciente = Paciente::create([
                        'CPF' => $v['cpf'], 'Nome' => trim($v['nome']), 'Telefone' => $v['telefone'],
                        'DataNasc' => $v['dataNasc'] ?? null, 'CodEndereco' => $endereco->Codigo,
                    ]);
                } elseif ($paciente->Telefone !== $v['telefone'] || mb_strtolower($paciente->Nome) !== mb_strtolower(trim($v['nome']))) {
                    // Paciente já existe e os dados não batem: a recepção confere. Nada é sobrescrito.
                    $obs .= " Conferir: nome/telefone informados no site = {$v['nome']} / {$v['telefone']}.";
                }

                foreach (['privacidade', 'termos'] as $tipoConsent) {
                    Consentimento::create([
                        'CPFpaciente' => $paciente->CPF, 'Tipo' => $tipoConsent,
                        'Versao' => Consentimento::VERSAO, 'IpHash' => LogAuditoria::hashIp($request->ip()),
                    ]);
                }

                $a = new Atendimento(['DataHora' => $inicio, 'CodTipo' => $tipo->Codigo, 'Status' => 'Agendado', 'Observacoes' => $obs]);
                $a->CPFpaciente = $paciente->CPF;
                $a->CodUsuario = null;
                $a->Origem = 'Site';
                $a->save();

                LogAuditoria::registrar('agendou_site', 'atendimento', (string) $a->Codigo);

                return $a;
            });
        });

        $google->sincronizar($atendimento);

        return response()->json([
            'protocolo' => 'PD-'.str_pad((string) $atendimento->Codigo, 6, '0', STR_PAD_LEFT),
            'dataHora' => $inicio->format('Y-m-d\TH:i'),
            'tipo' => $tipo->NomeTipo,
            'duracao' => $tipo->Duracao,
        ], 201);
    }
}
