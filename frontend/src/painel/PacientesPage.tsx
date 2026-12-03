import { keepPreviousData, useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { AlertTriangle, Search, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api, type Paginado } from '../lib/api';
import { dataBR, idade, mascaraTelefone } from '../lib/format';
import type { PacienteResumo } from '../lib/types';
import { PacienteFormDrawer } from './components/PacienteForm';
import { Button } from './ui/Button';
import { Avatar, EmptyState, ErrorState, PageHeader } from './ui/Display';
import { inputCls } from './ui/Form';
import { LinhaClicavel, LinhasSkeleton, LinhaVazia, Paginacao, Tabela, Td, Th } from './ui/Table';
import { useDebounce, msgErro } from './util';

/**
 * Lista de pacientes (LISTAR) + botão de cadastro (INSERIR).
 * A lista não traz CPF completo nem dados de saúde: só o necessário para achar a pessoa
 * (minimização de dados — LGPD). A ficha completa fica em /painel/pacientes/:id.
 */
export default function PacientesPage() {
    const navigate = useNavigate();
    const [busca, setBusca] = useState('');
    const [pagina, setPagina] = useState(1);
    const [novo, setNovo] = useState(false);
    const termo = useDebounce(busca.trim(), 300);

    // AJAX: GET /api/pacientes?busca=&page=
    const q = useQuery({
        queryKey: ['pacientes', { busca: termo, page: pagina, por_pagina: 20 }],
        queryFn: async () => (await api.get<Paginado<PacienteResumo>>('/pacientes', { params: { busca: termo || undefined, page: pagina, por_pagina: 20 } })).data,
        placeholderData: keepPreviousData,
    });
    const lista = q.data?.data ?? [];

    return (
        <>
            <PageHeader
                titulo="Pacientes"
                sub={q.data ? `${q.data.meta.total} ${q.data.meta.total === 1 ? 'paciente' : 'pacientes'}${termo ? ' encontrados' : ' cadastrados'}` : 'Cadastro de pacientes'}
                acoes={
                    <Button onClick={() => setNovo(true)}>
                        <UserPlus className="size-4" aria-hidden="true" /> Novo paciente
                    </Button>
                }
            />

            <div className="relative max-w-[420px]">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                    type="search"
                    className={clsx(inputCls, 'h-10 rounded-full pl-10')}
                    placeholder="Buscar por nome, CPF ou telefone"
                    aria-label="Buscar pacientes"
                    value={busca}
                    onChange={(e) => {
                        setBusca(e.target.value);
                        setPagina(1);
                    }}
                />
            </div>

            {q.isError ? (
                <ErrorState mensagem={msgErro(q.error)} onRetry={() => q.refetch()} />
            ) : (
                <Tabela label="Pacientes" minW="min-w-[860px]" className={clsx('transition-opacity', q.isPlaceholderData && 'opacity-60')}>
                    <thead>
                        <tr>
                            <Th>Paciente</Th>
                            <Th>CPF</Th>
                            <Th>Telefone</Th>
                            <Th>Cidade</Th>
                            <Th direita>Idade</Th>
                            <Th direita>Atend.</Th>
                            <Th>Último</Th>
                        </tr>
                    </thead>
                    <tbody>
                        {q.isLoading ? (
                            <LinhasSkeleton colunas={7} />
                        ) : lista.length === 0 ? (
                            <LinhaVazia colunas={7}>
                                <EmptyState
                                    icone={Users}
                                    titulo={termo ? 'Nenhum paciente encontrado' : 'Nenhum paciente cadastrado'}
                                    texto={termo ? `Nada encontrado para “${termo}”.` : 'Cadastre o primeiro paciente da clínica.'}
                                    acao={
                                        <Button variante="ghost" tamanho="sm" onClick={() => setNovo(true)}>
                                            <UserPlus className="size-4" aria-hidden="true" /> Novo paciente
                                        </Button>
                                    }
                                />
                            </LinhaVazia>
                        ) : (
                            lista.map((p) => {
                                const anos = idade(p.dataNasc);
                                return (
                                    <LinhaClicavel key={p.id} onAbrir={() => navigate(`/painel/pacientes/${p.id}`)} rotulo={`Abrir ficha de ${p.nome}`}>
                                        <Td>
                                            <span className="flex min-w-0 items-center gap-3">
                                                <Avatar nome={p.nome} tamanho="sm" />
                                                <span className="truncate font-medium">{p.nome}</span>
                                                {p.temAlerta && (
                                                    <span title="Possui alerta de saúde (alergia, medicamento…)" className="shrink-0">
                                                        <AlertTriangle className="size-4 text-warn" aria-label="Possui alerta de saúde" />
                                                    </span>
                                                )}
                                            </span>
                                        </Td>
                                        <Td className="font-mono text-[13px] whitespace-nowrap text-ink-2">{p.cpfMascarado}</Td>
                                        <Td className="whitespace-nowrap text-ink-2">{p.telefone ? mascaraTelefone(p.telefone) : '—'}</Td>
                                        <Td className="text-ink-2">{p.cidade ? `${p.cidade}/${p.uf}` : '—'}</Td>
                                        <Td direita className="tabular">
                                            {anos ?? '—'}
                                        </Td>
                                        <Td direita className="tabular">
                                            {p.totalAtendimentos ?? 0}
                                        </Td>
                                        <Td className="whitespace-nowrap text-ink-2">{p.ultimoAtendimento ? dataBR(p.ultimoAtendimento) : '—'}</Td>
                                    </LinhaClicavel>
                                );
                            })
                        )}
                    </tbody>
                </Tabela>
            )}

            {q.data && <Paginacao pagina={q.data.meta.current_page} ultima={q.data.meta.last_page} total={q.data.meta.total} onPagina={setPagina} rotulo="pacientes" />}

            <PacienteFormDrawer aberto={novo} onClose={() => setNovo(false)} onSalvo={(p) => navigate(`/painel/pacientes/${p.id}`)} />
        </>
    );
}
