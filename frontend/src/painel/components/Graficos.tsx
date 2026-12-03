import clsx from 'clsx';
import { animate, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { brl, MESES, MESES3, ymd } from '../../lib/format';

/*
 * Gráficos do painel feitos à mão em SVG (sem biblioteca extra).
 * Acessibilidade: cada barra tem um rótulo de texto para leitores de tela e
 * pode ser focada com Tab (mostra o mesmo balão que aparece com o mouse).
 */

/** Número que "conta" do valor anterior até o novo (efeito nos KPIs). */
export function CountUp({ valor, formato = (n) => Math.round(n).toLocaleString('pt-BR') }: { valor: number; formato?: (n: number) => string }) {
    const reduz = useReducedMotion();
    const [v, setV] = useState(reduz ? valor : 0);
    const anterior = useRef(reduz ? valor : 0);
    useEffect(() => {
        if (reduz) {
            setV(valor);
            return;
        }
        const c = animate(anterior.current, valor, { duration: 0.9, ease: [0.2, 0.8, 0.2, 1], onUpdate: setV });
        anterior.current = valor;
        return () => c.stop();
    }, [valor, reduz]);
    return (
        <>
            <span aria-hidden="true">{formato(v)}</span>
            <span className="sr-only">{formato(valor)}</span>
        </>
    );
}

/** "R$ 12,3 mil" para rótulos curtos. */
export function brlCurto(v: number) {
    if (v >= 1000) return `R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
    return brl(v);
}

type Mes = { mes: string; total: number; qtd: number };

/** Barras verticais: receita por mês (últimos meses). */
export function GraficoReceita({ dados }: { dados: Mes[] }) {
    const [foco, setFoco] = useState<number | null>(null);
    const reduz = useReducedMotion();
    const W = 600,
        H = 230,
        L = 56,
        R = 8,
        T = 24,
        B = 28;
    const max = Math.max(1, ...dados.map((d) => d.total));
    const passo = Math.pow(10, Math.floor(Math.log10(max)));
    let topo = Math.ceil(max / passo) * passo;
    if (topo / passo <= 3) topo = Math.ceil(max / (passo / 2)) * (passo / 2);
    const y = (v: number) => T + (H - T - B) * (1 - v / topo);
    const bw = (W - L - R) / Math.max(dados.length, 1);
    const w = Math.min(46, bw * 0.55);
    const chaveAtual = ymd(new Date()).slice(0, 7); // "YYYY-MM" do mês atual (fuso local)
    const rot = (m: string) => MESES3[Number(m.slice(5, 7)) - 1];
    const nome = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}`;

    if (!dados.length) return <p className="py-10 text-center text-sm text-muted">Ainda não há pagamentos registrados.</p>;

    const f = foco != null ? dados[foco] : null;
    const fx = foco != null ? ((L + bw * foco + bw / 2) / W) * 100 : 0;
    const fy = f ? (y(f.total) / H) * 100 : 0;

    return (
        <div className="relative">
            <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-visible" role="group" aria-label="Receita por mês">
                {[0, topo / 2, topo].map((t) => (
                    <g key={t} aria-hidden="true">
                        <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth={1} />
                        <text x={L - 8} y={y(t) + 4} textAnchor="end" className="fill-muted font-mono text-[11px]">
                            {t >= 1000 ? `${(t / 1000).toLocaleString('pt-BR')} mil` : t}
                        </text>
                    </g>
                ))}
                {dados.map((d, i) => {
                    const cx = L + bw * i + bw / 2;
                    const x = cx - w / 2;
                    const yy = y(d.total);
                    const hh = Math.max(0, H - B - yy);
                    const r = Math.min(5, hh);
                    const cur = d.mes === chaveAtual;
                    const path = hh > 0 ? `M${x},${H - B} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + w - r} Q${x + w},${yy} ${x + w},${yy + r} V${H - B} Z` : '';
                    return (
                        <g
                            key={d.mes}
                            tabIndex={0}
                            role="img"
                            aria-label={`${nome(d.mes)}: ${brl(d.total)} em ${d.qtd} atendimentos${cur ? ' (mês em andamento)' : ''}`}
                            onMouseEnter={() => setFoco(i)}
                            onMouseLeave={() => setFoco(null)}
                            onFocus={() => setFoco(i)}
                            onBlur={() => setFoco(null)}
                            className="cursor-default outline-none"
                        >
                            <rect x={L + bw * i} y={T} width={bw} height={H - T - B} fill="transparent" />
                            <motion.path
                                d={path}
                                className={clsx('transition-colors', foco === i ? 'fill-brand-ink' : cur ? 'fill-brand' : 'fill-[color-mix(in_srgb,var(--c-brand)_50%,var(--c-surface))]')}
                                style={{ originY: 1, transformBox: 'fill-box' }}
                                initial={reduz ? false : { scaleY: 0 }}
                                animate={{ scaleY: 1 }}
                                transition={{ duration: 0.8, delay: i * 0.05, ease: [0.2, 0.8, 0.2, 1] }}
                            />
                            {cur && (
                                <text x={cx} y={yy - 8} textAnchor="middle" className="fill-ink text-[12px] font-semibold" aria-hidden="true">
                                    {brlCurto(d.total)}
                                </text>
                            )}
                            <text x={cx} y={H - 8} textAnchor="middle" className="fill-muted font-mono text-[11px]" aria-hidden="true">
                                {rot(d.mes)}
                                {cur ? '*' : ''}
                            </text>
                        </g>
                    );
                })}
            </svg>
            {f && (
                <div
                    className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-xl bg-ink px-3 py-2 text-[12.5px] whitespace-nowrap text-bg shadow-float"
                    style={{ left: `${fx}%`, top: `${fy}%` }}
                    aria-hidden="true"
                >
                    <b className="block text-sm">{brl(f.total)}</b>
                    <span className="capitalize">{nome(f.mes)}</span> · {f.qtd} atend.
                </div>
            )}
            <p className="mt-1.5 text-xs text-muted">* mês em andamento</p>
        </div>
    );
}

/** Barras horizontais com rótulo e valor (por tipo, por forma de pagamento). */
export function BarrasH({ linhas, vazio = 'Sem dados no período.' }: { linhas: { rotulo: string; valor: number; texto: string }[]; vazio?: string }) {
    const reduz = useReducedMotion();
    const max = Math.max(1, ...linhas.map((l) => l.valor));
    if (!linhas.length) return <p className="py-6 text-center text-sm text-muted">{vazio}</p>;
    return (
        <ul className="flex flex-col gap-3">
            {linhas.map((l, i) => (
                <li key={l.rotulo} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-[13.5px]">
                    <span className="truncate">{l.rotulo}</span>
                    <span className="tabular text-ink-2">{l.texto}</span>
                    <span className="col-span-2 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                        <motion.span
                            className="block h-full origin-left rounded-full bg-brand"
                            style={{ width: `${(l.valor / max) * 100}%` }}
                            initial={reduz ? false : { scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{ duration: 0.9, delay: i * 0.06, ease: [0.2, 0.8, 0.2, 1] }}
                        />
                    </span>
                </li>
            ))}
        </ul>
    );
}
