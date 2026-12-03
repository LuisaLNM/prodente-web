import { keepPreviousData, useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { CalendarPlus, ClipboardList, Globe, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api, type Paginado } from '../lib/api';
import { addDias, brl, dataCurta, hora, ymd } from '../lib/format';
import { STATUS, STATUS_ROTULO, type Atendimento, type Status } from '../lib/types';
import { usePainel } from './PainelContext';
import { Button } from './ui/Button';
import { EmptyState, ErrorState, PageHeader, Pill, StatusPill } from './ui/Display';
import { inputCls, Segmented, SelectPill, Switch } from './ui/Form';
import { LinhaClicavel, LinhasSkeleton, LinhaVazia, Paginacao, Tabela, Td, Th } from './ui/Table';
import { useDebounce, useTipos, msgErro } from './util';

/*
 * Lista de atendimentos com filtros (LISTAR do CRUD).
 * Os filtros ficam na URL (?periodo=mes&status=Concluido&pendentes=1): dá para recarregar
 * ou compartilhar o link sem perder a busca. Cada mudança refaz o GET /api/atendimentos.
 */

type Periodo = 'hoje' | 'semana' | 'mes' | 'proximos' | 'todos';
const PERIODOS: { valor: Periodo; rotulo: string }[] = [
    { valor: 'hoje', rotulo: 'Hoje' },
    { valor: 'semana', rotulo: 'Esta semana' },
    { valor: 'mes', rotulo: 'Este mês' },
    { valor: 'proximos', rotulo: 'Próximos' },
    { valor: 'todos', rotulo: 'Todos' },
];

function intervalo(p: Periodo): { de?: string; ate?: string; ordem: 'asc' | 'desc' } {
    const h = new Date();
    switch (p) {
        case 'hoje':
            return { de: ymd(h), ate: ymd(h), ordem: 'asc' };
        case 'semana': {
            const seg = addDias(h, -((h.getDay() + 6) % 7));
            return { de: ymd(seg), ate: ymd(addDias(seg, 6)), ordem: 'asc' };
        }
        case 'mes':
            return { de: ymd(new Date(h.getFullYear(), h.getMonth(), 1)), ate: ymd(new Date(h.getFullYear(), h.getMonth() + 1, 0)), ordem: 'desc' };
        case 'proximos':
            return { de: ymd(h), ordem: 'asc' };
        default:
            return { ordem: 'desc' };
    }
}

export default function AtendimentosPage() {
    const { abrirAtendimento, novoAgendamento } = usePainel();
    const tipos = useTipos();
    const [params, setParams] = useSearchParams();

    const pendentes = params.get('pendentes') === '1';
    const periodo = (params.get('periodo') as Periodo) || (pendentes ? 'todos' : 'mes');
    const status = (params.get('status') as Status | null) ?? '';
    const tipo = params.get('tipo') ?? '';
    const pagina = Number(params.get('page') ?? 1);
    const [busca, setBusca] = useState(params.get('busca') ?? '');
    const termo = useDebounce(busca.trim(), 300);

    /** Altera um filtro na URL e volta para a página 1. */
    const setFiltro = (k: string, v: string | null) =>
        setParams(
            (p) => {
                const n = new URLSearchParams(p);
                if (v) n.set(k, v);
                else n.delete(k);
                if (k !== 'page') n.delete('page');
                return n;
            },
            { replace: true },
        );

    useEffect(() => {
        if (termo !== (params.get('busca') ?? '')) setFiltro('busca', termo || null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [termo]);

    const { de, ate, ordem } = intervalo(periodo);
    const filtros = { de, ate, ordem, status: status || undefined, tipo: tipo || undefined, busca: termo || undefined, pendentes: pendentes ? 1 : undefined, page: pagina, por_pagina: 25 };

    // AJAX: GET /api/atendimentos com os filtros como parâmetros de consulta.
    const q = useQuery({
        queryKey: ['atendimentos', filtros],
        queryFn: async () => (await api.get<Paginado<Atendimento>>('/atendimentos', { params: filtros })).data,
        placeholderData: keepPreviousData,
    });

    const lista = q.data?.data ?? [];
    const soma = lista.reduce((s, a) => s + (a.valor ?? 0), 0);

    return (
        <>
            <PageHeader
                titulo="Atendimentos"
                sub={q.data ? `${q.data.meta.total} ${q.data.meta.total === 1 ? 'atendimento encontrado' : 'atendimentos encontrados'}` : 'Histórico e próximos horários'}
                acoes={
                    <Button onClick={() => novoAgendamento()}>
                        <CalendarPlus className="size-4" aria-hidden="true" /> Novo agendamento
                    </Button>
                }
            />

            <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                    <Segmented label="Período" opcoes={PERIODOS} valor={periodo} onChange={(v) => setFiltro('periodo', v)} />
                    <div className="relative min-w-[200px] flex-1 sm:max-w-[300px]">
                        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                        <input type="search" className={clsx(inputCls, 'h-10 rounded-full pl-10')} placeholder="Nome do paciente" aria-label="Buscar por nome do paciente" value={busca} onChange={(e) => setBusca(e.target.value)} />
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    <Segmented
                        label="Status"
                        opcoes={[{ valor: '' as Status | '', rotulo: 'Todos' }, ...STATUS.map((s) => ({ valor: s as Status | '', rotulo: STATUS_ROTULO[s] }))]}
                        valor={status}
                        onChange={(v) => setFiltro('status', v || null)}
                    />
                    <SelectPill aria-label="Tipo de atendimento" value={tipo} onChange={(e) => setFiltro('tipo', e.target.value || null)}>
                        <option value="">Todos os tipos</option>
                        {(tipos.data ?? []).map((t) => (
                            <option key={t.codigo} value={t.codigo}>
                                {t.nome}
                            </option>
                        ))}
                    </SelectPill>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-surface py-1.5 pr-3.5 pl-2 text-[13.5px] ring-1 ring-line ring-inset">
                        <Switch checked={pendentes} onChange={(v) => setFiltro('pendentes', v ? '1' : null)} label="Só pagamentos pendentes" />
                        <span aria-hidden="true">Pagamento pendente</span>
                    </label>
                </div>
            </div>

            {q.isError ? (
                <ErrorState mensagem={msgErro(q.error)} onRetry={() => q.refetch()} />
            ) : (
                <Tabela label="Atendimentos" className={clsx('transition-opacity', q.isPlaceholderData && 'opacity-60')}>
                    <thead>
                        <tr>
                            <Th>Data</Th>
                            <Th>Paciente</Th>
                            <Th>Tipo</Th>
                            <Th>Status</Th>
                            <Th direita>Pagamento</Th>
                            <Th>Origem</Th>
                        </tr>
                    </thead>
                    <tbody>
                        {q.isLoading ? (
                            <LinhasSkeleton colunas={6} />
                        ) : lista.length === 0 ? (
                            <LinhaVazia colunas={6}>
                                <EmptyState icone={ClipboardList} titulo="Nenhum atendimento encontrado" texto="Ajuste os filtros ou escolha outro período." />
                            </LinhaVazia>
                        ) : (
                            lista.map((a) => (
                                <LinhaClicavel key={a.id} onAbrir={() => abrirAtendimento(a.id)} rotulo={`Abrir atendimento de ${a.paciente?.nome} em ${dataCurta(a.dataHora)} às ${hora(a.dataHora)}`}>
                                    <Td className="whitespace-nowrap">
                                        <span className="block">{dataCurta(a.dataHora)}</span>
                                        <small className="font-mono text-xs text-muted">
                                            {hora(a.dataHora)}
                                            {a.fim && ` – ${hora(a.fim)}`}
                                        </small>
                                    </Td>
                                    <Td>
                                        <span className="block font-medium">{a.paciente?.nome}</span>
                                    </Td>
                                    <Td className="text-ink-2">{a.tipo?.nome}</Td>
                                    <Td>
                                        <StatusPill status={a.status} />
                                    </Td>
                                    <Td direita className="whitespace-nowrap">
                                        {a.valor != null ? (
                                            <>
                                                <b className="tabular block font-semibold">{brl(a.valor)}</b>
                                                <small className="text-xs text-muted">{a.metodoPagamento}</small>
                                            </>
                                        ) : a.pagamentoPendente ? (
                                            <Pill tom="pendente">Pendente</Pill>
                                        ) : (
                                            <span className="text-muted">—</span>
                                        )}
                                    </Td>
                                    <Td className="text-ink-2">
                                        {a.origem === 'Site' ? (
                                            <span className="inline-flex items-center gap-1.5">
                                                <Globe className="size-3.5" aria-hidden="true" /> Site
                                            </span>
                                        ) : (
                                            'Clínica'
                                        )}
                                    </Td>
                                </LinhaClicavel>
                            ))
                        )}
                    </tbody>
                    {lista.length > 0 && (
                        <tfoot>
                            <tr className="bg-surface-2 font-semibold">
                                <td className="px-4 py-3" colSpan={4}>
                                    Total recebido {q.data && q.data.meta.last_page > 1 ? 'nesta página' : ''}
                                </td>
                                <td className="tabular px-4 py-3 text-right">{brl(soma)}</td>
                                <td />
                            </tr>
                        </tfoot>
                    )}
                </Tabela>
            )}

            {q.data && <Paginacao pagina={q.data.meta.current_page} ultima={q.data.meta.last_page} total={q.data.meta.total} onPagina={(p) => setFiltro('page', String(p))} rotulo="atendimentos" />}
        </>
    );
}
