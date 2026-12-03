import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { CalendarDays, CalendarRange, ClipboardList, TrendingUp, UserPlus, UserX, Wallet, type LucideIcon } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { brl, dataLonga, hora, MESES, ymd } from '../lib/format';
import type { Atendimento } from '../lib/types';
import { BarrasH, CountUp, GraficoReceita } from './components/Graficos';
import { usePainel } from './PainelContext';
import { Card, CardHeader, EmptyState, ErrorState, PageHeader, RAIL, Skeleton, StatusPill } from './ui/Display';
import { fimMin, minutos, primeiroNome, useAgora, msgErro } from './util';

/** Formato do GET /api/dashboard (campos com "?" só vêm para o Admin). */
type Dashboard = {
    hoje: Atendimento[];
    kpis: {
        atendimentosMes: number;
        atendimentosMesAnterior: number;
        pagamentosPendentes: number;
        novosPacientesMes: number;
        taxaFaltas: number;
        proximos7dias: number;
        receitaMes?: number;
        receitaMesAnterior?: number;
    };
    porTipo: { nome: string; qtd: number }[];
    receitaPorMes?: { mes: string; total: number; qtd: number }[];
    porMetodo?: { metodo: string; total: number }[];
};

/**
 * Tela inicial (dashboard). Uma única chamada AJAX (GET /api/dashboard) traz tudo.
 * Receita e formas de pagamento são financeiras: o servidor só envia para o Admin,
 * e por isso esses cartões nem aparecem para a Recepção.
 */
export default function InicioPage() {
    const { usuario } = useAuth();
    const { abrirAtendimento } = usePainel();
    const agora = useAgora();
    const q = useQuery({
        queryKey: ['dashboard'],
        queryFn: async () => {
            const d = (await api.get<Dashboard>('/dashboard')).data;
            // Somas do banco (DECIMAL) chegam como texto ("2250.00"): converte para número.
            return {
                ...d,
                porTipo: d.porTipo.map((t) => ({ ...t, qtd: Number(t.qtd) })),
                receitaPorMes: d.receitaPorMes?.map((m) => ({ ...m, total: Number(m.total), qtd: Number(m.qtd) })),
                porMetodo: d.porMetodo?.map((m) => ({ ...m, total: Number(m.total) })),
            };
        },
        refetchInterval: 60_000, // atualiza sozinho a cada minuto
    });

    const h = agora.getHours();
    const saudacao = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const hoje = ymd(agora);
    const d = q.data;
    const qtdHoje = d?.hoje.filter((a) => a.status !== 'Cancelado').length ?? 0;
    const mes = MESES[agora.getMonth()];

    return (
        <>
            <PageHeader
                titulo={`${saudacao}, ${primeiroNome(usuario?.nome ?? '')}`}
                sub={
                    <span className="first-letter:uppercase">
                        {dataLonga(hoje)}
                        {d && ` · ${qtdHoje} ${qtdHoje === 1 ? 'atendimento' : 'atendimentos'} hoje`}
                    </span>
                }
                acoes={
                    <Link to="/painel/agenda" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-surface px-3.5 text-[13px] font-medium ring-1 ring-line ring-inset hover:bg-surface-2">
                        <CalendarDays className="size-4" aria-hidden="true" /> Abrir agenda
                    </Link>
                }
            />

            {q.isError ? (
                <ErrorState mensagem={msgErro(q.error)} onRetry={() => q.refetch()} />
            ) : (
                <>
                    {/* KPIs */}
                    <div className="grid grid-cols-1 gap-3.5 min-[480px]:grid-cols-2 xl:grid-cols-3">
                        {!d ? (
                            Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[118px] rounded-card" />)
                        ) : (
                            <>
                                <Kpi icone={ClipboardList} rotulo={`Atendimentos em ${mes}`} valor={d.kpis.atendimentosMes} sub={<Delta atual={d.kpis.atendimentosMes} anterior={d.kpis.atendimentosMesAnterior} />} />
                                {usuario?.admin && d.kpis.receitaMes != null && (
                                    <Kpi
                                        icone={TrendingUp}
                                        rotulo={`Receita de ${mes}`}
                                        valor={d.kpis.receitaMes}
                                        formato={brl}
                                        sub={<Delta atual={d.kpis.receitaMes} anterior={d.kpis.receitaMesAnterior ?? 0} />}
                                    />
                                )}
                                <Kpi
                                    icone={Wallet}
                                    rotulo="Pagamentos pendentes"
                                    valor={d.kpis.pagamentosPendentes}
                                    destaque={d.kpis.pagamentosPendentes > 0}
                                    para="/painel/atendimentos?pendentes=1"
                                    sub={d.kpis.pagamentosPendentes ? 'Concluídos sem pagamento · ver lista →' : 'Tudo em dia'}
                                />
                                <Kpi icone={UserPlus} rotulo="Novos pacientes" valor={d.kpis.novosPacientesMes} sub={`Cadastrados em ${mes}`} />
                                <Kpi
                                    icone={UserX}
                                    rotulo="Taxa de faltas"
                                    valor={d.kpis.taxaFaltas * 100}
                                    formato={(n) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}
                                    sub="Últimos 30 dias"
                                />
                                <Kpi icone={CalendarRange} rotulo="Próximos 7 dias" valor={d.kpis.proximos7dias} sub="Atendimentos agendados" para="/painel/agenda" />
                            </>
                        )}
                    </div>

                    <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
                        {/* Agenda de hoje */}
                        <Card>
                            <CardHeader
                                titulo="Agenda de hoje"
                                sub={d ? `${qtdHoje} ${qtdHoje === 1 ? 'atendimento' : 'atendimentos'}` : undefined}
                                acao={
                                    <Link to="/painel/agenda" className="text-[13px] font-medium text-brand-ink hover:underline">
                                        Ver semana
                                    </Link>
                                }
                            />
                            {!d ? (
                                <div className="flex flex-col gap-2">
                                    {[0, 1, 2, 3].map((i) => (
                                        <Skeleton key={i} className="h-14 rounded-xl" />
                                    ))}
                                </div>
                            ) : d.hoje.length === 0 ? (
                                <EmptyState icone={CalendarDays} titulo="Nenhum atendimento hoje" texto="Use “Novo agendamento” para marcar um horário." />
                            ) : (
                                <ul className="flex flex-col">
                                    {[...d.hoje]
                                        .sort((a, b) => a.dataHora.localeCompare(b.dataHora))
                                        .map((a) => {
                                            const nowMin = agora.getHours() * 60 + agora.getMinutes();
                                            const agoraNele = a.status === 'Agendado' && minutos(a.dataHora) <= nowMin && nowMin < fimMin(a);
                                            return (
                                                <li key={a.id}>
                                                    <button
                                                        type="button"
                                                        onClick={() => abrirAtendimento(a.id)}
                                                        className={clsx(
                                                            'grid w-full cursor-pointer grid-cols-[52px_3px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors',
                                                            agoraNele ? 'bg-brand-soft' : 'hover:bg-surface-2',
                                                            a.status === 'Cancelado' && 'opacity-60',
                                                        )}
                                                    >
                                                        <span className="font-mono text-[13px] leading-tight">
                                                            {hora(a.dataHora)}
                                                            <small className="block text-[11px] text-muted">{a.tipo?.duracao} min</small>
                                                        </span>
                                                        <span className={clsx('self-stretch rounded-full', RAIL[a.status])} aria-hidden="true" />
                                                        <span className="min-w-0">
                                                            <b className="block truncate font-medium">{a.paciente?.nome}</b>
                                                            <small className="text-[12.5px] text-muted">
                                                                {a.tipo?.nome}
                                                                {agoraNele && <span className="font-medium text-brand-ink"> · em atendimento</span>}
                                                            </small>
                                                        </span>
                                                        <StatusPill status={a.status} />
                                                    </button>
                                                </li>
                                            );
                                        })}
                                </ul>
                            )}
                        </Card>

                        {/* Receita (Admin) ou atendimentos por tipo (Recepção) */}
                        {usuario?.admin ? (
                            <Card>
                                <CardHeader titulo="Receita por mês" sub="Valores recebidos" />
                                {!d ? <Skeleton className="h-56 rounded-xl" /> : <GraficoReceita dados={d.receitaPorMes ?? []} />}
                            </Card>
                        ) : (
                            <PorTipo d={d} />
                        )}
                    </div>

                    {usuario?.admin && (
                        <div className="grid gap-3.5 lg:grid-cols-2">
                            <PorTipo d={d} />
                            <Card>
                                <CardHeader titulo="Formas de pagamento" sub="Últimos 90 dias" />
                                {!d ? (
                                    <Skeleton className="h-40 rounded-xl" />
                                ) : (
                                    (() => {
                                        const tot = (d.porMetodo ?? []).reduce((s, m) => s + m.total, 0) || 1;
                                        return (
                                            <BarrasH
                                                linhas={[...(d.porMetodo ?? [])]
                                                    .sort((a, b) => b.total - a.total)
                                                    .map((m) => ({ rotulo: m.metodo, valor: m.total, texto: `${brl(m.total)} · ${Math.round((m.total / tot) * 100)}%` }))}
                                                vazio="Nenhum pagamento nos últimos 90 dias."
                                            />
                                        );
                                    })()
                                )}
                            </Card>
                        </div>
                    )}
                </>
            )}
        </>
    );
}

function PorTipo({ d }: { d?: Dashboard }) {
    return (
        <Card>
            <CardHeader titulo="Atendimentos por tipo" sub="Últimos 90 dias" />
            {!d ? (
                <Skeleton className="h-40 rounded-xl" />
            ) : (
                <BarrasH linhas={[...d.porTipo].sort((a, b) => b.qtd - a.qtd).map((t) => ({ rotulo: t.nome, valor: t.qtd, texto: String(t.qtd) }))} vazio="Nenhum atendimento nos últimos 90 dias." />
            )}
        </Card>
    );
}

function Kpi({
    icone: Icone,
    rotulo,
    valor,
    formato,
    sub,
    para,
    destaque,
}: {
    icone: LucideIcon;
    rotulo: string;
    valor: number;
    formato?: (n: number) => string;
    sub?: ReactNode;
    para?: string;
    destaque?: boolean;
}) {
    const reduz = useReducedMotion();
    const corpo = (
        <>
            <span className="flex items-center gap-2 text-[13px] text-ink-2">
                <Icone className={clsx('size-4', destaque ? 'text-warn' : 'text-muted')} aria-hidden="true" />
                {rotulo}
            </span>
            <span className={clsx('tabular text-[30px] leading-tight font-semibold tracking-[-0.03em]', destaque && 'text-warn')}>
                <CountUp valor={valor} formato={formato} />
            </span>
            {sub && <span className="text-[12.5px] text-muted">{sub}</span>}
        </>
    );
    const cls = 'flex min-w-0 flex-col gap-1.5 rounded-card bg-surface px-5 py-[18px] ring-1 ring-line ring-inset';
    return (
        <motion.div initial={reduz ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }} className="min-w-0">
            {para ? (
                <Link to={para} className={clsx(cls, 'h-full transition hover:-translate-y-0.5 hover:shadow-soft')}>
                    {corpo}
                </Link>
            ) : (
                <div className={clsx(cls, 'h-full')}>{corpo}</div>
            )}
        </motion.div>
    );
}

/** Variação percentual em relação ao mês anterior (verde subiu, vermelho caiu). */
function Delta({ atual, anterior }: { atual: number; anterior: number }) {
    if (!anterior) return <span>Sem dados do mês anterior</span>;
    const p = (atual - anterior) / anterior;
    const sobe = p >= 0;
    return (
        <span className="inline-flex flex-wrap items-center gap-1.5">
            <span className={clsx('tabular rounded-full px-1.5 py-px text-xs font-semibold', sobe ? 'bg-ok-soft text-ok' : 'bg-danger-soft text-danger')}>
                {sobe ? '▲' : '▼'} {Math.abs(p * 100).toFixed(0)}%
            </span>
            vs. mês anterior
        </span>
    );
}
