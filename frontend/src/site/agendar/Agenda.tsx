import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CalendarDays, ChevronLeft, ChevronRight, Loader2, Zap } from 'lucide-react';
import clsx from 'clsx';
import type { Tipo } from '../../lib/types';
import { DIAS3, MESES, addDias, dataLonga, parseYmd, ymd } from '../../lib/format';
import { useCalendario, useHorarios } from '../components/dados';
import { btn } from '../components/ui';
import { paraHm, paraMin } from './schema';

/*
 * Passo 3: calendário do mês + horários do dia (como no protótipo).
 *
 * Calendário (GET /publico/calendario): cada dia vem com um estado calculado no servidor
 *   livre (ponto verde + nº de horários) · poucos (âmbar, ≤ 4) · lotado (riscado)
 *   fechado (domingo) · indisponivel (passado ou além da janela de 60 dias).
 *   A barrinha embaixo do número mostra quanto do dia já está ocupado.
 * Dia (GET /publico/horarios): horários livres em "chips" (Manhã/Tarde) e, ao lado, a linha
 *   do tempo do expediente com os blocos ocupados hachurados (sem nome de paciente: o servidor
 *   manda só início e fim), o intervalo de almoço e o bloco escolhido com a duração real.
 */

const inicioMes = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const K = 0.62; // pixels por minuto na linha do tempo (10 h de expediente ≈ 372 px)

type Props = {
    tipo: Tipo;
    data: string | null;
    hora: string | null;
    onEscolher: (data: string | null, hora: string | null) => void;
    aviso?: string;
};

export function Agenda({ tipo, data, hora, onEscolher, aviso }: Props) {
    const reduzir = useReducedMotion();
    const hoje = new Date();
    const hojeStr = ymd(hoje);
    const [mes, setMes] = useState(() => inicioMes(data ? parseYmd(data) : hoje));
    const painelDia = useRef<HTMLDivElement>(null);

    const cal = useCalendario(tipo.codigo, ymd(mes).slice(0, 7));
    const janela = cal.data?.janelaDias ?? 60;
    const minMes = inicioMes(hoje);
    const maxMes = inicioMes(addDias(hoje, janela));

    const y = mes.getFullYear();
    const m = mes.getMonth();
    const vazios = new Date(y, m, 1).getDay();
    const nDias = new Date(y, m + 1, 0).getDate();

    const escolherDia = (d: string) => {
        onEscolher(d, null);
        // No celular o painel do dia fica embaixo do calendário: rola até ele.
        if (window.innerWidth < 1100) {
            setTimeout(() => painelDia.current?.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' }), 50);
        }
    };
    const rapido = (d: string, h: string) => {
        setMes(inicioMes(parseYmd(d)));
        onEscolher(d, h);
    };

    return (
        <div className="grid items-start gap-4 min-[1100px]:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
            {/* ---------- Calendário ---------- */}
            <div className="@container min-w-0 rounded-panel bg-surface p-4 shadow-[inset_0_0_0_1px_var(--c-line)] sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-[19px] font-semibold capitalize tracking-[-.02em]" aria-live="polite">
                        {MESES[m]} {y}
                        {cal.isFetching && <Loader2 className="ml-2 inline size-4 animate-spin align-[-2px] text-muted" aria-label="Carregando dias" />}
                    </h3>
                    <div className="flex gap-1">
                        <button type="button" className={btn.icone} disabled={mes <= minMes} onClick={() => setMes(new Date(y, m - 1, 1))} aria-label="Mês anterior">
                            <ChevronLeft className="size-[18px]" aria-hidden="true" />
                        </button>
                        <button type="button" className={btn.icone} disabled={mes >= maxMes} onClick={() => setMes(new Date(y, m + 1, 1))} aria-label="Próximo mês">
                            <ChevronRight className="size-[18px]" aria-hidden="true" />
                        </button>
                    </div>
                </div>
                <div className="grid grid-cols-7 gap-1" aria-hidden="true">
                    {DIAS3.map((d) => <span key={d} className="py-1.5 text-center text-[11.5px] font-[550] uppercase tracking-wider text-muted">{d}</span>)}
                </div>
                <div className={clsx('grid grid-cols-7 gap-1 transition-opacity', cal.isFetching && !cal.isLoading && 'opacity-60')} role="group" aria-label={`Dias de ${MESES[m]}`}>
                    {Array.from({ length: vazios }, (_, k) => <span key={`v${k}`} />)}
                    {Array.from({ length: nDias }, (_, k) => {
                        const n = k + 1;
                        const ds = ymd(new Date(y, m, n));
                        const dia = cal.data?.dias[ds];
                        const escolhido = data === ds;
                        const eHoje = ds === hojeStr;
                        const fechado = !dia || dia.estado === 'fechado' || dia.estado === 'indisponivel';
                        const lotado = dia?.estado === 'lotado';
                        const poucos = dia?.estado === 'poucos';
                        const livres = dia && 'livres' in dia ? dia.livres : 0;
                        const ocupacao = dia && 'ocupacao' in dia ? dia.ocupacao : 0;
                        const rotulo = !dia ? 'carregando'
                            : dia.estado === 'fechado' ? 'fechado'
                            : dia.estado === 'indisponivel' ? 'indisponível'
                            : lotado ? 'lotado, sem horários'
                            : `${livres} ${livres === 1 ? 'horário livre' : 'horários livres'}`;
                        return (
                            <button
                                key={ds}
                                type="button"
                                disabled={fechado}
                                onClick={() => escolherDia(ds)}
                                aria-pressed={escolhido}
                                aria-label={`${n} de ${MESES[m]}, ${rotulo}`}
                                title={rotulo}
                                className={clsx(
                                    'relative flex aspect-[1/1.1] min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[14px] tabular transition-[background-color,transform] duration-150 sm:aspect-auto sm:h-[68px] sm:text-[15px]',
                                    escolhido ? 'bg-btn text-on-btn' : !fechado && 'hover:bg-surface-2 active:scale-95',
                                    fechado && 'cursor-default text-muted opacity-50',
                                )}
                            >
                                {eHoje && !escolhido && <span className="absolute inset-[3px] rounded-[10px] shadow-[inset_0_0_0_1.5px_var(--c-brand)]" aria-hidden="true" />}
                                <span className={clsx('font-[550] leading-none', eHoje && !escolhido && 'text-brand-ink', lotado && 'line-through decoration-muted')}>{n}</span>
                                {dia && !fechado && (
                                    <>
                                        <span className={clsx('flex items-center gap-1 text-[10.5px] leading-none', escolhido ? 'text-on-btn/85' : 'text-muted')}>
                                            <i
                                                className={clsx(
                                                    'size-1.5 shrink-0 rounded-full',
                                                    escolhido ? 'bg-on-btn' : lotado ? 'shadow-[inset_0_0_0_1.5px_var(--c-muted)]' : poucos ? 'bg-warn' : 'bg-brand',
                                                )}
                                            />
                                            <span className="max-[380px]:hidden">{livres}<span className="hidden @[560px]:inline"> {livres === 1 ? 'livre' : 'livres'}</span></span>
                                        </span>
                                        <span className={clsx('absolute inset-x-[22%] bottom-1.5 hidden h-[3px] overflow-hidden rounded-full sm:block', escolhido ? 'bg-white/25' : 'bg-surface-2')}>
                                            <b
                                                className={clsx('absolute inset-y-0 left-0 w-full origin-left rounded-full', escolhido ? 'bg-on-btn' : 'bg-ink/30')}
                                                style={{ transform: `scaleX(${ocupacao})` }}
                                            />
                                        </span>
                                    </>
                                )}
                            </button>
                        );
                    })}
                </div>
                <ul className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line pt-3.5 text-[12.5px] text-ink-2">
                    <li className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-brand" aria-hidden="true" />Com horários (nº = livres)</li>
                    <li className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-warn" aria-hidden="true" />Poucos horários</li>
                    <li className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full shadow-[inset_0_0_0_1.5px_var(--c-muted)]" aria-hidden="true" />Lotado</li>
                    <li className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-surface-2" aria-hidden="true" />Fechado</li>
                </ul>
            </div>

            {/* ---------- Painel do dia ---------- */}
            <div ref={painelDia} className="min-w-0 scroll-mt-24 rounded-panel bg-surface p-4 shadow-[inset_0_0_0_1px_var(--c-line)] sm:p-5">
                {aviso && <p role="alert" className="mb-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{aviso}</p>}
                <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                        key={data ?? 'vazio'}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.25 }}
                    >
                        {data ? (
                            <PainelDia tipo={tipo} data={data} hora={hora} onHora={(h) => onEscolher(data, h)} diasMes={cal.data?.dias} onDia={escolherDia} />
                        ) : (
                            <div className="flex flex-col items-start gap-3 p-0.5">
                                <span className="grid size-[46px] place-items-center rounded-[14px] bg-surface-2 text-ink-2" aria-hidden="true">
                                    <CalendarDays className="size-5" />
                                </span>
                                <h3 className="text-[19px] font-semibold">Escolha um dia</h3>
                                <p className="max-w-[34em] text-sm text-ink-2">
                                    Os dias marcados em verde têm horário livre para <b>{tipo.nome}</b>, que ocupa{' '}
                                    <b className="font-mono">{tipo.duracao} min</b> da agenda. A barra embaixo de cada dia mostra quanto ele já está ocupado.
                                </p>
                                {cal.data?.proximo && (
                                    <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-[14px] bg-brand-soft p-3.5">
                                        <div>
                                            <small className="block text-xs text-ink-2">Próximo horário disponível</small>
                                            <b className="font-semibold">
                                                {dataLonga(cal.data.proximo.data)} às <span className="font-mono">{cal.data.proximo.hora}</span>
                                            </b>
                                        </div>
                                        <button type="button" className={btn.primario('sm')} onClick={() => rapido(cal.data!.proximo!.data, cal.data!.proximo!.hora)}>
                                            <Zap className="size-4" aria-hidden="true" /> Selecionar
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </motion.div>
                </AnimatePresence>
            </div>
        </div>
    );
}

function PainelDia({
    tipo, data, hora, onHora, diasMes, onDia,
}: {
    tipo: Tipo; data: string; hora: string | null; onHora: (h: string) => void;
    diasMes?: Record<string, { estado: string; livres?: number }>; onDia: (d: string) => void;
}) {
    const h = useHorarios(tipo.codigo, data);
    const horarios = h.data?.horarios ?? [];
    const manha = horarios.filter((x) => x < '12:00');
    const tarde = horarios.filter((x) => x >= '12:00');

    // Expediente do dia (para a linha do tempo).
    const blocos = (h.data?.expediente ?? []).map(([a, b]) => [paraMin(a), paraMin(b)] as const);
    const t0 = blocos[0]?.[0] ?? 480;
    const t1 = blocos[blocos.length - 1]?.[1] ?? 1080;
    const linhas: number[] = [];
    for (let x = Math.ceil(t0 / 60) * 60; x <= t1; x += 60) linhas.push(x);

    // Sugestão quando o dia está lotado: próximo dia do mesmo mês que tenha vaga.
    const proxDia = diasMes
        ? Object.entries(diasMes).find(([d, v]) => d > data && (v.estado === 'livre' || v.estado === 'poucos'))?.[0]
        : undefined;

    const chips = (lista: string[]) => (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(70px,1fr))] gap-1.5">
            {lista.map((x) => (
                <motion.button
                    key={x}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => onHora(x)}
                    aria-pressed={hora === x}
                    className={clsx(
                        'h-[38px] rounded-[10px] font-mono text-[13.5px] transition-[background-color,box-shadow,transform] duration-150',
                        hora === x ? 'scale-[1.03] bg-btn text-on-btn' : 'shadow-[inset_0_0_0_1px_var(--c-line)] hover:bg-brand-soft hover:shadow-[inset_0_0_0_1.5px_var(--c-brand)]',
                    )}
                >
                    {x}
                </motion.button>
            ))}
        </div>
    );

    return (
        <>
            <div className="mb-3.5">
                <h3 className="text-[19px] font-semibold tracking-[-.02em] first-letter:uppercase">{dataLonga(data)}</h3>
                <p className="mt-1 text-[13px] text-muted" aria-live="polite">
                    {h.isLoading ? 'Buscando horários…' : `${horarios.length} ${horarios.length === 1 ? 'horário livre' : 'horários livres'} para ${tipo.nome.toLowerCase()} · `}
                    {!h.isLoading && <span className="font-mono">{tipo.duracao} min</span>}
                </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-[150px_minmax(0,1fr)]">
                {/* Linha do tempo: decorativa (aria-hidden); a escolha acessível é feita pelos chips. */}
                <div className="relative ml-[38px] hidden border-l border-line sm:block" style={{ height: (t1 - t0) * K }} aria-hidden="true">
                    {linhas.map((x) => (
                        <div key={x} className="absolute -left-[38px] right-0 border-t border-dashed border-line font-mono text-[10.5px] text-muted" style={{ top: (x - t0) * K }}>
                            <span className="absolute -top-[7px] left-0 bg-surface pr-1">{paraHm(x)}</span>
                        </div>
                    ))}
                    {blocos.slice(1).map(([ini], k) => {
                        const fimAnterior = blocos[k][1];
                        return (
                            <div key={`i${k}`} className="absolute left-1 right-0.5 flex items-center px-1.5 text-[10.5px] italic text-muted" style={{ top: (fimAnterior - t0) * K, height: (ini - fimAnterior) * K }}>
                                Intervalo
                            </div>
                        );
                    })}
                    {(h.data?.ocupados ?? []).map(([a, b]) => {
                        const ia = paraMin(a), ib = paraMin(b);
                        return (
                            <div key={a} className="pd-hatch absolute left-1 right-0.5 overflow-hidden rounded-[7px] px-1.5 py-0.5 text-[10.5px] text-muted" style={{ top: (ia - t0) * K + 1, height: (ib - ia) * K - 2 }}>
                                {ib - ia >= 30 ? 'Ocupado' : ''}
                            </div>
                        );
                    })}
                    <AnimatePresence>
                        {hora && (
                            <motion.div
                                key="escolha"
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1, y: (paraMin(hora) - t0) * K + 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                                className="absolute left-1 right-0.5 top-0 overflow-hidden rounded-[7px] bg-btn px-1.5 py-0.5 text-[10.5px] font-semibold text-on-btn shadow-[0_6px_16px_-6px_color-mix(in_srgb,var(--c-brand)_80%,transparent)]"
                                style={{ height: tipo.duracao * K - 2 }}
                            >
                                {hora}–{paraHm(paraMin(hora) + tipo.duracao)}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                <div>
                    {h.isLoading ? (
                        <div className="grid grid-cols-[repeat(auto-fill,minmax(70px,1fr))] gap-1.5" aria-busy="true">
                            {Array.from({ length: 8 }, (_, k) => <div key={k} className="h-[38px] animate-pulse rounded-[10px] bg-surface-2" />)}
                        </div>
                    ) : h.isError ? (
                        <p className="text-sm text-danger">Não foi possível carregar os horários. <button type="button" className="underline" onClick={() => h.refetch()}>Tentar de novo</button></p>
                    ) : horarios.length === 0 ? (
                        <div className="flex flex-col items-start gap-3">
                            <p className="text-sm text-ink-2">Não há um intervalo livre de <b className="font-mono">{tipo.duracao} min</b> neste dia.</p>
                            {proxDia && (
                                <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-[14px] bg-brand-soft p-3.5">
                                    <div>
                                        <small className="block text-xs text-ink-2">Próximo dia com horário</small>
                                        <b className="font-semibold first-letter:uppercase">{dataLonga(proxDia)}</b>
                                    </div>
                                    <button type="button" className={btn.primario('sm')} onClick={() => onDia(proxDia)}>Ver horários</button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <>
                            {manha.length > 0 && (
                                <>
                                    <h4 className="mb-2 mt-1 text-[11.5px] font-semibold uppercase tracking-[.08em] text-muted">Manhã</h4>
                                    <div className="mb-3.5">{chips(manha)}</div>
                                </>
                            )}
                            {tarde.length > 0 && (
                                <>
                                    <h4 className="mb-2 mt-1 text-[11.5px] font-semibold uppercase tracking-[.08em] text-muted">Tarde</h4>
                                    {chips(tarde)}
                                </>
                            )}
                        </>
                    )}
                </div>
            </div>
        </>
    );
}
