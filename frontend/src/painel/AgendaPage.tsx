import { keepPreviousData, useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState, type MouseEvent } from 'react';
import { useSearchParams } from 'react-router';
import { api, type Paginado } from '../lib/api';
import { addDias, DIAS3, hora, MESES3, parseYmd, ymd } from '../lib/format';
import { STATUS_ROTULO, type Atendimento } from '../lib/types';
import { usePainel } from './PainelContext';
import { Button } from './ui/Button';
import { ErrorState, PageHeader } from './ui/Display';
import { fimMin, hm, minutos, useAgora, msgErro } from './util';

/*
 * Agenda semanal (segunda a sábado).
 * Cada atendimento vira um bloco posicionado pela hora de início (top) e duração (height).
 * AJAX: GET /api/atendimentos?de=segunda&ate=sábado&por_pagina=300 (uma chamada por semana).
 */

const T0 = 7 * 60 + 30; // 07:30
const T1 = 18 * 60 + 30; // 18:30
const K = 1.1; // pixels por minuto
const ALTURA = (T1 - T0) * K;

/** Horários fechados (almoço, antes/depois do expediente, sábado à tarde). Iguais às regras do servidor. */
const fechados = (diaSemana: number): [number, number][] =>
    diaSemana === 6
        ? [
              [T0, 480],
              [720, T1],
          ]
        : [
              [T0, 480],
              [720, 810],
              [1080, T1],
          ];

const COR: Record<Atendimento['status'], string> = {
    Agendado: 'bg-info-soft border-info',
    Concluido: 'bg-ok-soft border-ok',
    Faltou: 'bg-danger-soft border-danger opacity-75',
    Cancelado: 'bg-danger-soft border-danger opacity-60 line-through decoration-1',
};

/** Segunda-feira da semana de uma data (domingo conta como a semana seguinte). */
function segundaDe(d: Date) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    if (x.getDay() === 0) x.setDate(x.getDate() + 1);
    return addDias(x, -(x.getDay() - 1));
}

/**
 * Distribui atendimentos que se sobrepõem em "faixas" lado a lado
 * (ex.: um cancelado e um novo no mesmo horário).
 */
function emFaixas(lista: Atendimento[]) {
    const ord = [...lista].sort((a, b) => a.dataHora.localeCompare(b.dataHora));
    const res: { a: Atendimento; faixa: number; total: number }[] = [];
    let grupo: { a: Atendimento; faixa: number; total: number }[] = [];
    let fimGrupo = -1;
    let fins: number[] = [];
    const fechar = () => {
        const n = Math.max(1, fins.length);
        grupo.forEach((g) => (g.total = n));
        res.push(...grupo);
        grupo = [];
        fins = [];
    };
    for (const a of ord) {
        const ini = minutos(a.dataHora);
        if (ini >= fimGrupo && grupo.length) fechar();
        let faixa = fins.findIndex((f) => f <= ini);
        if (faixa === -1) {
            faixa = fins.length;
            fins.push(fimMin(a));
        } else fins[faixa] = fimMin(a);
        grupo.push({ a, faixa, total: 1 });
        fimGrupo = Math.max(fimGrupo, fimMin(a));
    }
    fechar();
    return res;
}

export default function AgendaPage() {
    const { abrirAtendimento, novoAgendamento } = usePainel();
    const [params, setParams] = useSearchParams();
    const agora = useAgora();
    const [hover, setHover] = useState<{ dia: string; min: number } | null>(null);

    const segunda = params.get('semana') ? segundaDe(parseYmd(params.get('semana')!)) : segundaDe(new Date());
    const dias = Array.from({ length: 6 }, (_, i) => addDias(segunda, i));
    const de = ymd(dias[0]);
    const ate = ymd(dias[5]);
    const hoje = ymd(agora);
    const irPara = (d: Date) => setParams(ymd(segundaDe(d)) === ymd(segundaDe(new Date())) ? {} : { semana: ymd(d) }, { replace: true });

    const q = useQuery({
        queryKey: ['atendimentos', { de, ate, por_pagina: 300, ordem: 'asc' }],
        queryFn: async () => (await api.get<Paginado<Atendimento>>('/atendimentos', { params: { de, ate, por_pagina: 300, ordem: 'asc' } })).data.data,
        placeholderData: keepPreviousData, // mantém a semana anterior na tela enquanto carrega a nova
    });

    const porDia = useMemo(() => {
        const m: Record<string, Atendimento[]> = {};
        for (const a of q.data ?? []) (m[a.dataHora.slice(0, 10)] ??= []).push(a);
        return m;
    }, [q.data]);

    const total = (q.data ?? []).filter((a) => a.status !== 'Cancelado').length;
    const rotulo =
        dias[0].getMonth() === dias[5].getMonth()
            ? `${dias[0].getDate()} – ${dias[5].getDate()} ${MESES3[dias[5].getMonth()]} ${dias[5].getFullYear()}`
            : `${dias[0].getDate()} ${MESES3[dias[0].getMonth()]} – ${dias[5].getDate()} ${MESES3[dias[5].getMonth()]} ${dias[5].getFullYear()}`;

    // Converte a posição do mouse em um horário (arredondado para 15 min).
    const minDoClique = (e: MouseEvent<HTMLDivElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        return Math.floor((T0 + (e.clientY - r.top) / K) / 15) * 15;
    };
    const livre = (diaSemana: number, min: number) => !fechados(diaSemana).some(([a, b]) => min >= a && min < b);

    const nowMin = agora.getHours() * 60 + agora.getMinutes();

    return (
        <>
            <PageHeader
                titulo="Agenda"
                sub={`${rotulo} · ${q.data ? `${total} ${total === 1 ? 'atendimento' : 'atendimentos'}` : 'carregando…'}`}
                acoes={
                    <div className="flex items-center gap-1.5">
                        <Button variante="ghost" tamanho="icon" onClick={() => irPara(addDias(segunda, -7))} aria-label="Semana anterior">
                            <ChevronLeft className="size-4" />
                        </Button>
                        <Button variante="ghost" tamanho="sm" onClick={() => irPara(new Date())}>
                            Hoje
                        </Button>
                        <Button variante="ghost" tamanho="icon" onClick={() => irPara(addDias(segunda, 7))} aria-label="Próxima semana">
                            <ChevronRight className="size-4" />
                        </Button>
                        <Button tamanho="sm" onClick={() => novoAgendamento()} className="ml-1.5">
                            <CalendarPlus className="size-4" aria-hidden="true" /> Agendar
                        </Button>
                    </div>
                }
            />

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-muted" aria-label="Legenda">
                {(
                    [
                        ['bg-info', 'Agendado'],
                        ['bg-ok', 'Concluído'],
                        ['bg-danger', 'Faltou / Cancelado'],
                    ] as const
                ).map(([c, t]) => (
                    <span key={t} className="inline-flex items-center gap-1.5">
                        <span className={clsx('size-2.5 rounded-full', c)} /> {t}
                    </span>
                ))}
                <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm ring-[1.5px] ring-warn" /> Pagamento pendente
                </span>
                <span className="ml-auto hidden md:inline">Clique em um horário vazio para agendar.</span>
            </div>

            {q.isError ? (
                <ErrorState mensagem={msgErro(q.error)} onRetry={() => q.refetch()} />
            ) : (
                <div className={clsx('overflow-x-auto rounded-card bg-surface ring-1 ring-line ring-inset transition-opacity', q.isFetching && !q.isLoading && 'opacity-70')} aria-busy={q.isFetching}>
                    <div className="grid min-w-[860px] grid-cols-[56px_repeat(6,minmax(130px,1fr))]">
                        {/* Cabeçalho dos dias */}
                        <div className="sticky top-0 border-b border-line bg-surface" />
                        {dias.map((d) => {
                            const k = ymd(d);
                            const n = (porDia[k] ?? []).filter((a) => a.status !== 'Cancelado').length;
                            return (
                                <div key={k} className="flex items-center justify-between border-b border-l border-line bg-surface px-2.5 py-3">
                                    <span className="flex items-center gap-1.5">
                                        <span className="text-xs tracking-[.06em] text-muted uppercase">{DIAS3[d.getDay()]}</span>
                                        <b className={clsx('tabular text-xl font-semibold tracking-tight', k === hoje && 'rounded-full bg-btn px-2 text-on-btn')}>{d.getDate()}</b>
                                    </span>
                                    {n > 0 && <span className="tabular rounded-full bg-surface-2 px-2 font-mono text-[11px] text-ink-2">{n}</span>}
                                </div>
                            );
                        })}

                        {/* Coluna de horários */}
                        <div className="relative" style={{ height: ALTURA }} aria-hidden="true">
                            {Array.from({ length: 11 }, (_, i) => 480 + i * 60).map((m) => (
                                <span key={m} className="absolute right-2 -translate-y-[7px] font-mono text-[10.5px] text-muted" style={{ top: (m - T0) * K }}>
                                    {hm(m)}
                                </span>
                            ))}
                        </div>

                        {/* Colunas dos dias */}
                        {dias.map((d) => {
                            const k = ymd(d);
                            const ds = d.getDay();
                            return (
                                <div
                                    key={k}
                                    className="relative cursor-copy border-l border-line"
                                    style={{ height: ALTURA }}
                                    onMouseMove={(e) => {
                                        const m = minDoClique(e);
                                        setHover(livre(ds, m) ? { dia: k, min: m } : null);
                                    }}
                                    onMouseLeave={() => setHover(null)}
                                    onClick={(e) => {
                                        const m = minDoClique(e);
                                        if (livre(ds, m)) novoAgendamento({ data: k, hora: hm(m) });
                                    }}
                                >
                                    {/* linhas de hora e meia hora */}
                                    {Array.from({ length: 22 }, (_, i) => 480 + i * 30).map((m) => (
                                        <span key={m} aria-hidden="true" className={clsx('pointer-events-none absolute inset-x-0 border-t border-line', m % 60 && 'border-dashed opacity-60')} style={{ top: (m - T0) * K }} />
                                    ))}
                                    {/* blocos fechados (hachurados) */}
                                    {fechados(ds).map(([a, b]) => (
                                        <span
                                            key={a}
                                            aria-hidden="true"
                                            className="pointer-events-none absolute inset-x-0 cursor-not-allowed"
                                            style={{
                                                top: (a - T0) * K,
                                                height: (b - a) * K,
                                                background: 'repeating-linear-gradient(135deg, color-mix(in srgb, var(--c-line) 70%, transparent) 0 6px, transparent 6px 12px)',
                                            }}
                                        />
                                    ))}
                                    {/* fantasma do horário sob o mouse */}
                                    {hover?.dia === k && (
                                        <span
                                            aria-hidden="true"
                                            className="pointer-events-none absolute inset-x-1 flex items-center rounded-lg border border-dashed border-brand bg-brand-soft/70 px-2 font-mono text-[11px] text-brand-ink"
                                            style={{ top: (hover.min - T0) * K, height: 15 * K }}
                                        >
                                            + {hm(hover.min)}
                                        </span>
                                    )}
                                    {/* atendimentos */}
                                    {emFaixas(porDia[k] ?? []).map(({ a, faixa, total: n }) => {
                                        const ini = minutos(a.dataHora);
                                        const alt = Math.max((fimMin(a) - ini) * K, 22);
                                        return (
                                            <button
                                                key={a.id}
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    abrirAtendimento(a.id);
                                                }}
                                                onMouseMove={(e) => e.stopPropagation()}
                                                onMouseEnter={() => setHover(null)}
                                                aria-label={`${hora(a.dataHora)}, ${a.paciente?.nome}, ${a.tipo?.nome}, ${STATUS_ROTULO[a.status]}${a.pagamentoPendente ? ', pagamento pendente' : ''}`}
                                                className={clsx(
                                                    'absolute z-[1] cursor-pointer overflow-hidden rounded-lg border-l-[3px] px-1.5 py-1 text-left text-[11.5px] leading-tight text-ink transition hover:z-[2] hover:shadow-soft motion-safe:hover:scale-[1.02]',
                                                    COR[a.status],
                                                    a.pagamentoPendente && 'ring-[1.5px] ring-warn ring-inset',
                                                )}
                                                style={{
                                                    top: (ini - T0) * K + 1,
                                                    height: alt - 2,
                                                    left: `calc(${(faixa / n) * 100}% + 3px)`,
                                                    width: `calc(${100 / n}% - 6px)`,
                                                }}
                                            >
                                                <b className="block truncate font-semibold">
                                                    <span className="font-mono font-normal opacity-80">{hora(a.dataHora)}</span> {a.paciente?.nome}
                                                </b>
                                                {alt > 34 && <span className="block truncate opacity-80">{a.tipo?.nome}</span>}
                                            </button>
                                        );
                                    })}
                                    {/* linha do "agora" */}
                                    {k === hoje && nowMin >= T0 && nowMin <= T1 && (
                                        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-[3] h-0.5 bg-danger" style={{ top: (nowMin - T0) * K }}>
                                            <span className="absolute -top-1 -left-[5px] size-2.5 rounded-full bg-danger" />
                                        </span>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </>
    );
}
