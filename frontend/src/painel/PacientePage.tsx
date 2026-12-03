import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import clsx from 'clsx';
import { AlertTriangle, ArrowLeft, CalendarPlus, Eye, EyeOff, History, MapPin, Pencil, Phone, Trash2, UserX } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { brl, dataBR, dataCurta, hora, idade, mascaraCep, mascaraCpf, mascaraTelefone } from '../lib/format';
import type { Paciente } from '../lib/types';
import { PacienteFormDrawer } from './components/PacienteForm';
import { usePainel } from './PainelContext';
import { Button } from './ui/Button';
import { ConfirmDialog } from './ui/Dialog';
import { Avatar, Card, EmptyState, ErrorState, Pill, SecTitulo, Skeleton, StatusPill } from './ui/Display';
import { useToast } from './ui/Toast';
import { msgErro } from './util';

/**
 * Ficha do paciente (ver, EDITAR e EXCLUIR).
 * AJAX: GET /api/pacientes/{uuid} — o servidor registra na auditoria quem abriu a ficha (LGPD),
 * porque ela tem dados de saúde (informações adicionais).
 */
export default function PacientePage() {
    const { id = '' } = useParams();
    const { usuario } = useAuth();
    const { abrirAtendimento, novoAgendamento } = usePainel();
    const navigate = useNavigate();
    const qc = useQueryClient();
    const toast = useToast();
    const reduz = useReducedMotion();
    const [verCpf, setVerCpf] = useState(false);
    const [editar, setEditar] = useState(false);
    const [excluir, setExcluir] = useState(false);
    const [erroExcluir, setErroExcluir] = useState<string | null>(null);

    const q = useQuery({
        queryKey: ['paciente', id],
        queryFn: async () => (await api.get<{ data: Paciente }>(`/pacientes/${id}`)).data.data,
        staleTime: 30_000,
        retry: (n, e) => !(e instanceof AxiosError && e.response?.status === 404) && n < 1,
    });

    // AJAX: DELETE /api/pacientes/{uuid}. Só Admin. 409 = tem histórico (não pode apagar).
    const remover = useMutation({
        mutationFn: () => api.delete(`/pacientes/${id}`),
        onSuccess: () => {
            qc.removeQueries({ queryKey: ['paciente', id] });
            qc.invalidateQueries({ queryKey: ['pacientes'] });
            qc.invalidateQueries({ queryKey: ['dashboard'] });
            toast('Paciente excluído');
            navigate('/painel/pacientes', { replace: true });
        },
        onError: (e) => setErroExcluir(msgErro(e)),
    });

    if (q.isError) {
        const nf = q.error instanceof AxiosError && q.error.response?.status === 404;
        return nf ? (
            <EmptyState
                icone={UserX}
                titulo="Paciente não encontrado"
                texto="Ele pode ter sido excluído."
                acao={
                    <Link to="/painel/pacientes" className="text-sm font-medium text-brand-ink hover:underline">
                        Voltar para pacientes
                    </Link>
                }
            />
        ) : (
            <ErrorState mensagem={msgErro(q.error)} onRetry={() => q.refetch()} />
        );
    }

    const p = q.data;
    if (!p) {
        return (
            <div className="flex flex-col gap-5" aria-busy="true">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-40 rounded-card" />
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {[0, 1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-20 rounded-2xl" />
                    ))}
                </div>
                <Skeleton className="h-64 rounded-card" />
            </div>
        );
    }

    const ats = p.atendimentos ?? [];
    const totalPago = ats.reduce((s, a) => s + (a.valor ?? 0), 0);
    const pendencias = ats.filter((a) => a.pagamentoPendente).length;
    const faltas = ats.filter((a) => a.status === 'Faltou').length;
    const anos = idade(p.dataNasc);
    const e = p.endereco;
    const endereco = e ? [[e.rua, e.numero].filter(Boolean).join(', '), e.bairro, `${e.cidade}/${e.uf}`, e.cep && `CEP ${mascaraCep(e.cep)}`].filter(Boolean).join(' · ') : null;

    return (
        <>
            <Link to="/painel/pacientes" className="inline-flex items-center gap-1.5 self-start text-[13.5px] text-muted hover:text-ink">
                <ArrowLeft className="size-4" aria-hidden="true" /> Pacientes
            </Link>

            <Card className="flex flex-col gap-5 p-6">
                <div className="flex flex-wrap items-start gap-4">
                    <Avatar nome={p.nome} tamanho="lg" />
                    <div className="min-w-0 flex-1">
                        <h1 className="text-2xl font-semibold tracking-[-0.03em] sm:text-[28px]">{p.nome}</h1>
                        <p className="text-[13.5px] text-muted">
                            {anos != null ? `${anos} anos · nascido(a) em ${dataBR(p.dataNasc)}` : 'Data de nascimento não informada'}
                            {p.criadoEm && ` · paciente desde ${dataBR(p.criadoEm)}`}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button
                            onClick={() =>
                                novoAgendamento({ paciente: { id: p.id, nome: p.nome, telefone: p.telefone, cpfMascarado: p.cpfMascarado, temAlerta: p.temAlerta } })
                            }
                        >
                            <CalendarPlus className="size-4" aria-hidden="true" /> Agendar
                        </Button>
                        <Button variante="ghost" onClick={() => setEditar(true)}>
                            <Pencil className="size-4" aria-hidden="true" /> Editar
                        </Button>
                        {/* Excluir só aparece para o Admin (o servidor também confere: 403 para a Recepção). */}
                        {usuario?.admin && (
                            <Button
                                variante="danger"
                                onClick={() => {
                                    setErroExcluir(null);
                                    setExcluir(true);
                                }}
                                aria-label="Excluir paciente"
                            >
                                <Trash2 className="size-4" aria-hidden="true" />
                            </Button>
                        )}
                    </div>
                </div>

                <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                    <div className="flex flex-col gap-0.5">
                        <dt className="text-xs text-muted">CPF</dt>
                        <dd className="flex items-center gap-2 font-mono">
                            <span>{verCpf ? mascaraCpf(p.cpf) : p.cpfMascarado}</span>
                            <button
                                type="button"
                                onClick={() => setVerCpf(!verCpf)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 font-sans text-xs text-brand-ink hover:bg-brand-soft"
                                aria-pressed={verCpf}
                            >
                                {verCpf ? <EyeOff className="size-3.5" aria-hidden="true" /> : <Eye className="size-3.5" aria-hidden="true" />}
                                {verCpf ? 'ocultar' : 'mostrar'}
                            </button>
                        </dd>
                    </div>
                    <div className="flex flex-col gap-0.5">
                        <dt className="text-xs text-muted">Telefone</dt>
                        <dd className="flex items-center gap-1.5">
                            <Phone className="size-3.5 text-muted" aria-hidden="true" />
                            {p.telefone ? (
                                <a href={`tel:+55${p.telefone}`} className="hover:text-brand-ink hover:underline">
                                    {mascaraTelefone(p.telefone)}
                                </a>
                            ) : (
                                '—'
                            )}
                        </dd>
                    </div>
                    <div className="flex flex-col gap-0.5 lg:col-span-1">
                        <dt className="text-xs text-muted">Endereço</dt>
                        <dd className="flex items-start gap-1.5">
                            <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted" aria-hidden="true" />
                            {endereco ?? '—'}
                        </dd>
                    </div>
                </dl>

                {p.infAdicionais && (
                    <div role="note" className="flex gap-3 rounded-2xl bg-warn-soft px-4 py-3 text-sm">
                        <AlertTriangle className="mt-0.5 size-[18px] shrink-0 text-warn" aria-hidden="true" />
                        <div>
                            <b className="block font-semibold text-warn">Atenção — informações de saúde</b>
                            <p className="whitespace-pre-line text-ink">{p.infAdicionais}</p>
                        </div>
                    </div>
                )}
            </Card>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {(
                    [
                        ['Atendimentos', String(ats.length), false],
                        ['Total pago', brl(totalPago), false],
                        ['Pagamentos pendentes', String(pendencias), pendencias > 0],
                        ['Faltas', String(faltas), faltas > 0],
                    ] as const
                ).map(([r, v, alerta]) => (
                    <div key={r} className="rounded-2xl bg-surface px-4 py-3 ring-1 ring-line ring-inset">
                        <small className="block text-xs text-muted">{r}</small>
                        <b className={clsx('tabular text-lg font-semibold tracking-tight', alerta && 'text-warn')}>{v}</b>
                    </div>
                ))}
            </div>

            <Card>
                <SecTitulo>Histórico de atendimentos</SecTitulo>
                {ats.length === 0 ? (
                    <EmptyState icone={History} titulo="Nenhum atendimento ainda" texto="Os atendimentos deste paciente aparecem aqui." />
                ) : (
                    <ol className="relative mt-3 flex flex-col gap-0.5 before:absolute before:top-4 before:bottom-4 before:left-[16px] before:w-px before:bg-line">
                        {ats.map((a, i) => (
                            <motion.li key={a.id} initial={reduz ? false : { opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 10) * 0.03 }}>
                                <button
                                    type="button"
                                    onClick={() => abrirAtendimento(a.id)}
                                    className="relative grid w-full cursor-pointer grid-cols-[14px_minmax(0,1fr)_auto] items-start gap-3 rounded-xl p-2.5 text-left hover:bg-surface-2"
                                >
                                    <span
                                        aria-hidden="true"
                                        className={clsx(
                                            'mt-1.5 size-2.5 rounded-full ring-[3px] ring-surface',
                                            a.status === 'Agendado' ? 'bg-info' : a.status === 'Concluido' ? 'bg-ok' : 'bg-danger',
                                        )}
                                    />
                                    <span className="min-w-0">
                                        <b className="block font-medium">{a.tipo?.nome}</b>
                                        <small className="text-[12.5px] text-muted">
                                            {dataCurta(a.dataHora)} {a.dataHora.slice(0, 4)} · {hora(a.dataHora)}
                                            {a.registradoPor && ` · por ${a.registradoPor}`}
                                        </small>
                                        {a.observacoes && <small className="mt-0.5 block truncate text-[12.5px] text-ink-2 italic">“{a.observacoes}”</small>}
                                    </span>
                                    <span className="flex flex-col items-end gap-1 text-[13px]">
                                        <StatusPill status={a.status} />
                                        {a.valor != null ? <span className="tabular text-ink-2">{brl(a.valor)}</span> : a.pagamentoPendente ? <Pill tom="pendente">Pendente</Pill> : null}
                                    </span>
                                </button>
                            </motion.li>
                        ))}
                    </ol>
                )}
            </Card>

            <PacienteFormDrawer aberto={editar} onClose={() => setEditar(false)} paciente={p} />

            <ConfirmDialog
                aberto={excluir}
                onClose={() => setExcluir(false)}
                onConfirm={() => remover.mutate()}
                carregando={remover.isPending}
                erro={erroExcluir}
                titulo="Excluir paciente?"
                confirmar="Excluir paciente"
                mensagem={
                    <>
                        O cadastro de <b className="text-ink">{p.nome}</b> será apagado definitivamente. Pacientes com atendimentos no histórico não podem ser excluídos.
                    </>
                }
            />
        </>
    );
}
