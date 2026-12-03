import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../lib/api';
import { SoAdmin } from './components/SoAdmin';
import { EmptyState, ErrorState, PageHeader, Pill, type TomPill } from './ui/Display';
import { SelectPill } from './ui/Form';
import { LinhasSkeleton, LinhaVazia, Tabela, Td, Th } from './ui/Table';
import { dataHoraBR, tempoRelativo, msgErro } from './util';

type Registro = { id: number; quando: string | null; usuario: string | null; acao: string; entidade: string | null; registro: string | null };

/** Nome amigável + cor de cada ação gravada pelo servidor. */
const ACOES: Record<string, [string, TomPill]> = {
    login: ['Entrou no painel', 'concluido'],
    login_falhou: ['Senha incorreta', 'pendente'],
    login_bloqueado: ['Conta bloqueada', 'cancelado'],
    logout: ['Saiu do painel', 'neutro'],
    criou: ['Criou', 'info'],
    alterou: ['Alterou', 'info'],
    excluiu: ['Excluiu', 'cancelado'],
    visualizou: ['Visualizou ficha', 'neutro'],
    agendou_site: ['Agendou pelo site', 'brand'],
    google_conectou: ['Conectou Google', 'brand'],
    google_desconectou: ['Desconectou Google', 'neutro'],
};
const ENTIDADES: Record<string, string> = {
    paciente: 'Paciente',
    atendimento: 'Atendimento',
    tipo_atendimento: 'Tipo de atendimento',
    usuario: 'Usuário',
};

/**
 * Auditoria (só Admin): quem fez o quê e quando — login, alterações, quem abriu fichas.
 * Exigência da LGPD para dados de saúde. AJAX: GET /api/auditoria (últimos 200 registros).
 */
export default function AuditoriaPage() {
    return (
        <SoAdmin>
            <Auditoria />
        </SoAdmin>
    );
}

function Auditoria() {
    const [acao, setAcao] = useState('');
    const q = useQuery({
        queryKey: ['auditoria'],
        queryFn: async () => (await api.get<{ data: Registro[] }>('/auditoria')).data.data,
        refetchInterval: 60_000,
    });
    const lista = useMemo(() => (q.data ?? []).filter((r) => !acao || r.acao === acao), [q.data, acao]);

    return (
        <>
            <PageHeader
                titulo="Auditoria"
                sub="Registro de acessos e alterações (últimos 200 eventos). Ninguém pode editar ou apagar estes registros pelo painel."
                acoes={
                    <SelectPill aria-label="Filtrar por ação" value={acao} onChange={(e) => setAcao(e.target.value)}>
                        <option value="">Todas as ações</option>
                        {Object.entries(ACOES).map(([k, [r]]) => (
                            <option key={k} value={k}>
                                {r}
                            </option>
                        ))}
                    </SelectPill>
                }
            />

            {q.isError ? (
                <ErrorState mensagem={msgErro(q.error)} onRetry={() => q.refetch()} />
            ) : (
                <Tabela label="Registros de auditoria">
                    <thead>
                        <tr>
                            <Th>Quando</Th>
                            <Th>Usuário</Th>
                            <Th>Ação</Th>
                            <Th>Item</Th>
                        </tr>
                    </thead>
                    <tbody>
                        {q.isLoading ? (
                            <LinhasSkeleton colunas={4} linhas={8} />
                        ) : lista.length === 0 ? (
                            <LinhaVazia colunas={4}>
                                <EmptyState icone={ShieldCheck} titulo="Nenhum registro" texto={acao ? 'Nenhum evento com essa ação.' : undefined} />
                            </LinhaVazia>
                        ) : (
                            lista.map((r) => {
                                const [rot, tom] = ACOES[r.acao] ?? [r.acao, 'neutro' as TomPill];
                                return (
                                    <tr key={r.id} className="[&:last-child>td]:border-b-0">
                                        <Td className="whitespace-nowrap">
                                            <span className="block">{tempoRelativo(r.quando)}</span>
                                            <small className="font-mono text-xs text-muted">{dataHoraBR(r.quando?.replace('T', ' ') ?? null)}</small>
                                        </Td>
                                        <Td>{r.usuario ?? <span className="text-muted">Visitante do site</span>}</Td>
                                        <Td>
                                            <Pill tom={tom}>{rot}</Pill>
                                        </Td>
                                        <Td className="text-ink-2">
                                            {r.entidade ? (
                                                <>
                                                    {ENTIDADES[r.entidade] ?? r.entidade}
                                                    {r.registro && <small className="block max-w-[260px] truncate font-mono text-xs text-muted">{r.registro}</small>}
                                                </>
                                            ) : (
                                                (r.registro ?? '—')
                                            )}
                                        </Td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </Tabela>
            )}
        </>
    );
}
