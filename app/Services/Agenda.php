<?php

namespace App\Services;

use App\Models\Atendimento;
use Illuminate\Support\Carbon;

/**
 * Regras da agenda da clínica, em PHP.
 *
 * As mesmas regras existem no banco (procedure valida_atendimento). Aqui elas
 * servem para MOSTRAR ao paciente só os horários que cabem, antes de ele
 * tentar salvar. Horários são tratados em "minutos desde 00:00":
 * 08:00 = 480, 12:00 = 720, 13:30 = 810, 18:00 = 1080.
 */
class Agenda
{
    /** Início de atendimento sempre em múltiplos de 15 minutos. */
    public const PASSO = 15;

    /** Quantos dias à frente o site aceita agendamento. */
    public const JANELA_DIAS = 60;

    /** Antecedência mínima para agendar no mesmo dia (minutos). */
    public const ANTECEDENCIA = 30;

    /** Funcionamento por dia da semana (0 = domingo ... 6 = sábado). */
    public const EXPEDIENTE = [
        1 => [[480, 720], [810, 1080]],
        2 => [[480, 720], [810, 1080]],
        3 => [[480, 720], [810, 1080]],
        4 => [[480, 720], [810, 1080]],
        5 => [[480, 720], [810, 1080]],
        6 => [[480, 720]],
    ];

    public static function hm(int $min): string
    {
        return sprintf('%02d:%02d', intdiv($min, 60), $min % 60);
    }

    public static function minutos(string $hm): int
    {
        [$h, $m] = array_map('intval', explode(':', $hm));

        return $h * 60 + $m;
    }

    /** Blocos de expediente de uma data, ex.: [[480,720],[810,1080]]. */
    public function blocos(Carbon $data): array
    {
        return self::EXPEDIENTE[$data->dayOfWeek] ?? [];
    }

    /** Minutos totais de expediente no dia (para calcular % de ocupação). */
    public function capacidade(Carbon $data): int
    {
        return array_sum(array_map(fn ($b) => $b[1] - $b[0], $this->blocos($data)));
    }

    /**
     * Intervalos ocupados por dia, num período, com UMA consulta ao banco.
     * Retorna ['2026-12-03' => [[480, 525], [600, 690]], ...]
     */
    public function ocupadosNoPeriodo(Carbon $de, Carbon $ate, ?int $ignorar = null): array
    {
        $lista = Atendimento::query()
            ->with('tipo:Codigo,Duracao')
            ->where('Status', '!=', 'Cancelado')
            ->whereBetween('DataHora', [$de->copy()->startOfDay(), $ate->copy()->endOfDay()])
            ->when($ignorar, fn ($q) => $q->where('Codigo', '!=', $ignorar))
            ->get(['Codigo', 'DataHora', 'CodTipo']);

        $porDia = [];
        foreach ($lista as $a) {
            $ini = $a->DataHora->hour * 60 + $a->DataHora->minute;
            $porDia[$a->DataHora->toDateString()][] = [$ini, $ini + $a->tipo->Duracao];
        }

        return $porDia;
    }

    /**
     * Horários de início livres (em minutos) para um atendimento de $duracao minutos.
     * Um horário só aparece se o atendimento INTEIRO couber no bloco e não encostar em outro.
     */
    public function horariosLivres(Carbon $data, int $duracao, ?int $ignorar = null, bool $permitirPassado = false, ?array $ocupados = null): array
    {
        $blocos = $this->blocos($data);
        if (! $blocos) {
            return [];
        }

        $minimo = 0;
        if (! $permitirPassado) {
            $hoje = now()->startOfDay();
            if ($data->lt($hoje)) {
                return [];
            }
            if ($data->isSameDay($hoje)) {
                $minimo = now()->hour * 60 + now()->minute + self::ANTECEDENCIA;
            }
        }

        $ocupados ??= $this->ocupadosNoPeriodo($data, $data, $ignorar)[$data->toDateString()] ?? [];

        $livres = [];
        foreach ($blocos as [$abre, $fecha]) {
            for ($t = $abre; $t + $duracao <= $fecha; $t += self::PASSO) {
                if ($t < $minimo) {
                    continue;
                }
                foreach ($ocupados as [$s, $e]) {
                    if ($t < $e && $t + $duracao > $s) {
                        continue 2; // sobrepõe um atendimento: pula este horário
                    }
                }
                $livres[] = $t;
            }
        }

        return $livres;
    }

    /** Resumo de um mês para o calendário: livres e % ocupado por dia. */
    public function mes(int $ano, int $mes, int $duracao): array
    {
        $inicio = Carbon::create($ano, $mes, 1)->startOfDay();
        $fim = $inicio->copy()->endOfMonth();
        $limite = now()->startOfDay()->addDays(self::JANELA_DIAS);
        $ocupadosMes = $this->ocupadosNoPeriodo($inicio, $fim);

        $dias = [];
        for ($d = $inicio->copy(); $d->lte($fim); $d->addDay()) {
            $chave = $d->toDateString();
            $cap = $this->capacidade($d);
            $ocupados = $ocupadosMes[$chave] ?? [];
            if (! $cap) {
                $dias[$chave] = ['estado' => 'fechado'];

                continue;
            }
            if ($d->lt(now()->startOfDay()) || $d->gt($limite)) {
                $dias[$chave] = ['estado' => 'indisponivel'];

                continue;
            }
            $livres = count($this->horariosLivres($d->copy(), $duracao, null, false, $ocupados));
            $minOcupados = array_sum(array_map(fn ($o) => $o[1] - $o[0], $ocupados));
            $dias[$chave] = [
                'estado' => $livres ? ($livres <= 4 ? 'poucos' : 'livre') : 'lotado',
                'livres' => $livres,
                'ocupacao' => round(min(1, $minOcupados / $cap), 2),
            ];
        }

        return $dias;
    }

    /** Primeiro horário livre a partir de uma data. */
    public function proximoLivre(int $duracao, ?Carbon $desde = null): ?array
    {
        $desde ??= now()->startOfDay();
        $fim = $desde->copy()->addDays(self::JANELA_DIAS);
        $ocupados = $this->ocupadosNoPeriodo($desde, $fim);
        for ($d = $desde->copy(); $d->lte($fim); $d->addDay()) {
            $livres = $this->horariosLivres($d->copy(), $duracao, null, false, $ocupados[$d->toDateString()] ?? []);
            if ($livres) {
                return ['data' => $d->toDateString(), 'hora' => self::hm($livres[0])];
            }
        }

        return null;
    }

    /** O atendimento cabe neste horário? (usado na validação antes de salvar) */
    public function cabe(Carbon $dataHora, int $duracao, ?int $ignorar = null, bool $permitirPassado = false): bool
    {
        $min = $dataHora->hour * 60 + $dataHora->minute;

        return in_array($min, $this->horariosLivres($dataHora->copy()->startOfDay(), $duracao, $ignorar, $permitirPassado), true);
    }
}
