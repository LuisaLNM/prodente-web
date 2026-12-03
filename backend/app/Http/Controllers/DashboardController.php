<?php

namespace App\Http\Controllers;

use App\Http\Resources\AtendimentoResource;
use App\Models\Atendimento;
use App\Models\Paciente;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Números da tela inicial do painel. Valores financeiros só para o Admin. */
class DashboardController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $admin = $request->user()->isAdmin();
        $hoje = now();
        $inicioMes = $hoje->copy()->startOfMonth();
        $mesPassado = $inicioMes->copy()->subMonth();

        $doDia = Atendimento::with(['tipo', 'paciente:CPF,Uuid,Nome,Telefone'])
            ->whereDate('DataHora', $hoje->toDateString())->orderBy('DataHora')->get();

        $contarMes = fn ($de, $ate) => Atendimento::whereBetween('DataHora', [$de, $ate])->where('Status', '!=', 'Cancelado')->count();
        $receita = fn ($de, $ate) => (float) Atendimento::whereBetween('DataHora', [$de, $ate])->sum('Valor');

        $ultimos30 = Atendimento::where('DataHora', '>=', $hoje->copy()->subDays(30))->where('DataHora', '<', $hoje);
        $realizados = (clone $ultimos30)->whereIn('Status', ['Concluido', 'Faltou'])->count();
        $faltas = (clone $ultimos30)->where('Status', 'Faltou')->count();

        $dados = [
            'hoje' => AtendimentoResource::collection($doDia),
            'kpis' => [
                'atendimentosMes' => $contarMes($inicioMes, $hoje->copy()->endOfMonth()),
                'atendimentosMesAnterior' => $contarMes($mesPassado, $mesPassado->copy()->endOfMonth()),
                'pagamentosPendentes' => Atendimento::where('Status', 'Concluido')->whereNull('Valor')->count(),
                'novosPacientesMes' => Paciente::where('CriadoEm', '>=', $inicioMes)->count(),
                'taxaFaltas' => $realizados ? round($faltas / $realizados, 3) : 0,
                'proximos7dias' => Atendimento::where('Status', 'Agendado')->whereBetween('DataHora', [$hoje, $hoje->copy()->addDays(7)])->count(),
            ],
            // Agrupamento feito no banco (GROUP BY), só com colunas fixas.
            'porTipo' => DB::table('atendimento as a')->join('tipo_atendimento as t', 't.Codigo', '=', 'a.CodTipo')
                ->where('a.DataHora', '>=', $hoje->copy()->subDays(90))->where('a.Status', '!=', 'Cancelado')
                ->groupBy('t.NomeTipo')->orderByDesc('qtd')->get([DB::raw('t.NomeTipo as nome'), DB::raw('COUNT(*) as qtd')]),
        ];

        if ($admin) {
            $dados['kpis']['receitaMes'] = $receita($inicioMes, $hoje->copy()->endOfMonth());
            $dados['kpis']['receitaMesAnterior'] = $receita($mesPassado, $mesPassado->copy()->endOfMonth());
            $dados['receitaPorMes'] = DB::table('atendimento')->whereNotNull('Valor')
                ->where('DataHora', '>=', $inicioMes->copy()->subMonths(5))
                ->groupBy('mes')->orderBy('mes')
                ->get([DB::raw("DATE_FORMAT(DataHora, '%Y-%m') as mes"), DB::raw('SUM(Valor) as total'), DB::raw('COUNT(*) as qtd')])
                ->map(fn ($l) => ['mes' => $l->mes, 'total' => (float) $l->total, 'qtd' => (int) $l->qtd]);
            $dados['porMetodo'] = DB::table('atendimento')->whereNotNull('Valor')->where('DataHora', '>=', $hoje->copy()->subDays(90))
                ->groupBy('MetodoPagamento')->orderByDesc('total')
                ->get([DB::raw('MetodoPagamento as metodo'), DB::raw('SUM(Valor) as total')])
                ->map(fn ($l) => ['metodo' => $l->metodo, 'total' => (float) $l->total]); // número, não texto
        }

        return response()->json($dados);
    }
}
