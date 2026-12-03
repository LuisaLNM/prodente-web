import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { AlertTriangle, Search, UserPlus, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { api, errosDeValidacao, type Paginado } from '../../lib/api';
import { dataLonga, mascaraTelefone, parseYmd, ymd } from '../../lib/format';
import type { Atendimento, PacienteResumo } from '../../lib/types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Dialog';
import { Avatar, Skeleton } from '../ui/Display';
import { Chip, Field, inputCls, Textarea } from '../ui/Form';
import { useToast } from '../ui/Toast';
import { invalidarAtendimentos, proximoDiaUtil, useDebounce, useTipos, msgErro } from '../util';
import { PacienteForm } from './PacienteForm';
import { SlotPicker } from './SlotPicker';

/** Paciente já escolhido (mínimo necessário para mostrar e enviar). */
export type PacienteEscolhido = { id: string; nome: string; telefone?: string | null; cpfMascarado?: string; temAlerta?: boolean };
export type PrefillAgendamento = { paciente?: PacienteEscolhido; data?: string; hora?: string };

/**
 * Novo agendamento feito pela equipe, em 3 passos na mesma tela:
 *  A) paciente (buscar ou cadastrar)  B) tipo  C) dia + horário livre.
 * No fim: AJAX POST /api/atendimentos. O servidor confere de novo se o horário está livre
 * (outra pessoa pode ter marcado no mesmo instante) e devolve 422 em "hora" se não couber.
 */
export function NovoAgendamentoModal({ aberto, onClose, prefill, sessao }: { aberto: boolean; onClose: () => void; prefill: PrefillAgendamento; sessao: number }) {
    return (
        <Modal aberto={aberto} onClose={onClose} titulo="Novo agendamento" largura="max-w-[1040px]">
            <Conteudo key={sessao} prefill={prefill} onClose={onClose} />
        </Modal>
    );
}

function diaInicial(p?: string) {
    if (p) return p;
    const h = new Date();
    return h.getDay() === 0 ? ymd(proximoDiaUtil(h)) : ymd(h);
}

function Passo({ n, titulo, children, ok }: { n: string; titulo: string; children: ReactNode; ok?: boolean }) {
    return (
        <section className="flex flex-col gap-3" aria-label={titulo}>
            <h3 className="flex items-center gap-2.5 text-[15px] font-semibold">
                <span className={clsx('grid size-6 place-items-center rounded-full text-xs font-bold transition', ok ? 'bg-brand text-white' : 'bg-surface-2 text-ink-2')}>{n}</span>
                {titulo}
            </h3>
            {children}
        </section>
    );
}

function Conteudo({ prefill, onClose }: { prefill: PrefillAgendamento; onClose: () => void }) {
    const qc = useQueryClient();
    const toast = useToast();
    const tipos = useTipos();

    const [paciente, setPaciente] = useState<PacienteEscolhido | null>(prefill.paciente ?? null);
    const [cadastrando, setCadastrando] = useState(false);
    const [busca, setBusca] = useState('');
    const [tipo, setTipo] = useState<number | null>(null);
    const [data, setData] = useState(diaInicial(prefill.data));
    const [hora, setHora] = useState(prefill.hora ?? '');
    const [obs, setObs] = useState('');
    const [erroHora, setErroHora] = useState<string | undefined>();
    const [erroGeral, setErroGeral] = useState<string | null>(null);

    const termo = useDebounce(busca.trim(), 250);
    // AJAX: GET /api/pacientes?busca= (nome, CPF ou telefone)
    const resultados = useQuery({
        queryKey: ['pacientes', { busca: termo, por_pagina: 8 }],
        queryFn: async () => (await api.get<Paginado<PacienteResumo>>('/pacientes', { params: { busca: termo, por_pagina: 8 } })).data.data,
        enabled: !paciente && !cadastrando && termo.length >= 2,
    });

    const criar = useMutation({
        mutationFn: async () =>
            (
                await api.post<{ data: Atendimento }>('/atendimentos', {
                    paciente: paciente!.id,
                    tipo,
                    data,
                    hora,
                    observacoes: obs.trim() || null,
                })
            ).data.data,
        onSuccess: () => {
            invalidarAtendimentos(qc);
            toast(`Agendado: ${paciente!.nome.split(' ')[0]}, ${dataLonga(data).split(',')[1]?.trim()} às ${hora}`);
            onClose();
        },
        onError: (e) => {
            const er = errosDeValidacao(e);
            if (er.hora) setErroHora(er.hora[0]);
            const outros = Object.entries(er)
                .filter(([k]) => k !== 'hora')
                .map(([, v]) => v[0]);
            setErroGeral(outros.length ? outros.join(' ') : er.hora ? null : msgErro(e));
            qc.invalidateQueries({ queryKey: ['horarios'] }); // recarrega os horários livres
        },
    });

    const pronto = !!paciente && !!tipo && !!data && !!hora;
    const tiposAtivos = (tipos.data ?? []).filter((t) => t.ativo);

    return (
        <div className={clsx('grid gap-7', !cadastrando && 'lg:grid-cols-[340px_minmax(0,1fr)]')}>
            {/* Passo A — paciente */}
            <Passo n="1" titulo="Paciente" ok={!!paciente}>
                {paciente ? (
                    <div className="flex items-center gap-3 rounded-2xl bg-brand-soft p-3.5 ring-[1.5px] ring-brand ring-inset">
                        <Avatar nome={paciente.nome} />
                        <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold">{paciente.nome}</p>
                            <p className="truncate text-[12.5px] text-ink-2">{[paciente.cpfMascarado, paciente.telefone && mascaraTelefone(paciente.telefone)].filter(Boolean).join(' · ') || 'Paciente selecionado'}</p>
                        </div>
                        {paciente.temAlerta && <AlertTriangle className="size-4 text-warn" aria-label="Possui alerta de saúde" />}
                        <Button variante="subtle" tamanho="icon" onClick={() => setPaciente(null)} aria-label="Trocar paciente">
                            <X className="size-4" />
                        </Button>
                    </div>
                ) : cadastrando ? (
                    <div className="rounded-2xl bg-surface p-4 ring-1 ring-line ring-inset">
                        <p className="mb-3 text-sm font-medium">Cadastrar novo paciente</p>
                        <PacienteForm
                            onCancelar={() => setCadastrando(false)}
                            onSalvo={(p) => {
                                setCadastrando(false);
                                setPaciente({ id: p.id, nome: p.nome, telefone: p.telefone, cpfMascarado: p.cpfMascarado, temAlerta: p.temAlerta });
                            }}
                        />
                    </div>
                ) : (
                    <div className="flex flex-col gap-2">
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                            <input
                                className={clsx(inputCls, 'pl-10')}
                                placeholder="Nome, CPF ou telefone"
                                aria-label="Buscar paciente"
                                value={busca}
                                onChange={(e) => setBusca(e.target.value)}
                                data-autofocus
                            />
                        </div>
                        <div className="flex max-h-[280px] flex-col gap-1 overflow-y-auto" role="listbox" aria-label="Pacientes encontrados">
                            {termo.length < 2 ? (
                                <p className="px-2 py-3 text-[13px] text-muted">Digite pelo menos 2 letras para buscar.</p>
                            ) : resultados.isLoading ? (
                                [0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-xl" />)
                            ) : !resultados.data?.length ? (
                                <p className="px-2 py-3 text-[13px] text-muted">Nenhum paciente encontrado.</p>
                            ) : (
                                resultados.data.map((p) => (
                                    <button
                                        key={p.id}
                                        type="button"
                                        role="option"
                                        aria-selected={false}
                                        onClick={() => setPaciente(p)}
                                        className="flex w-full cursor-pointer items-center gap-3 rounded-xl p-2.5 text-left hover:bg-surface focus-visible:bg-surface"
                                    >
                                        <Avatar nome={p.nome} tamanho="sm" />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-medium">{p.nome}</span>
                                            <small className="block text-xs text-muted">
                                                {p.cpfMascarado}
                                                {p.telefone ? ` · ${mascaraTelefone(p.telefone)}` : ''}
                                            </small>
                                        </span>
                                        {p.temAlerta && <AlertTriangle className="size-4 text-warn" aria-label="Possui alerta" />}
                                    </button>
                                ))
                            )}
                        </div>
                        <Button variante="ghost" onClick={() => setCadastrando(true)} className="self-start">
                            <UserPlus className="size-4" aria-hidden="true" /> Cadastrar novo paciente
                        </Button>
                    </div>
                )}
            </Passo>

            <div className="flex min-w-0 flex-col gap-7">
                {/* Passo B — tipo */}
                <Passo n="2" titulo="Tipo de atendimento" ok={!!tipo}>
                    {tipos.isLoading ? (
                        <div className="flex flex-wrap gap-2">
                            {[0, 1, 2, 3].map((i) => (
                                <Skeleton key={i} className="h-10 w-36 rounded-full" />
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-wrap gap-2" role="group" aria-label="Tipos">
                            {tiposAtivos.map((t) => (
                                <Chip key={t.codigo} ativo={t.codigo === tipo} onClick={() => setTipo(t.codigo)}>
                                    {t.nome} <small className="font-mono opacity-70">{t.duracao} min</small>
                                </Chip>
                            ))}
                        </div>
                    )}
                </Passo>

                {/* Passo C — dia e horário */}
                <Passo n="3" titulo="Dia e horário" ok={!!hora && !!tipo}>
                    <SlotPicker
                        tipo={tipo}
                        data={data}
                        hora={hora}
                        onData={(d) => {
                            setData(d);
                            setErroHora(undefined);
                        }}
                        onHora={(h) => {
                            setHora(h);
                            setErroHora(undefined);
                        }}
                        erroHora={erroHora}
                    />
                    {data < ymd(new Date()) && (
                        <p className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-[13px] text-warn">
                            Data no passado ({parseYmd(data).toLocaleDateString('pt-BR')}): será um lançamento retroativo.
                        </p>
                    )}
                </Passo>

                <Field label="Observações" opcional>
                    {(p) => <Textarea {...p} rows={2} value={obs} onChange={(e) => setObs(e.target.value)} maxLength={2000} placeholder="Ex.: primeira consulta, indicação da Dra. Ana" />}
                </Field>

                {erroGeral && (
                    <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
                        {erroGeral}
                    </p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-line pt-4">
                    {!pronto && <span className="mr-auto text-[13px] text-muted">Escolha paciente, tipo e horário.</span>}
                    <Button variante="ghost" onClick={onClose}>
                        Cancelar
                    </Button>
                    <Button
                        tamanho="lg"
                        disabled={!pronto}
                        carregando={criar.isPending}
                        onClick={() => {
                            setErroGeral(null);
                            setErroHora(undefined);
                            criar.mutate();
                        }}
                    >
                        Confirmar agendamento
                    </Button>
                </div>
            </div>
        </div>
    );
}
