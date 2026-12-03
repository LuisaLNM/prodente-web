import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { CalendarClock, CalendarCheck2, CalendarX2, Check, ExternalLink, Phone, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, errosDeValidacao } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { brl, dataLonga, hora, mascaraTelefone } from '../../lib/format';
import { METODOS, STATUS, STATUS_ROTULO, type Atendimento, type Metodo, type Status } from '../../lib/types';
import { Button } from '../ui/Button';
import { ConfirmDialog, Drawer } from '../ui/Dialog';
import { Avatar, KV, Pill, SecTitulo, Skeleton, StatusPill } from '../ui/Display';
import { Chip, Field, MoneyInput, Textarea } from '../ui/Form';
import { useToast } from '../ui/Toast';
import { invalidarAtendimentos, useTipos, msgErro } from '../util';
import { SlotPicker } from './SlotPicker';

/**
 * Gaveta de detalhes de um atendimento (abre a partir do início, agenda, listas e ficha).
 * Todas as ações usam AJAX: PUT /api/atendimentos/{id} com só os campos que mudaram,
 * e DELETE /api/atendimentos/{id} (só Admin — o servidor devolve 403 para a Recepção).
 */
export function AtendimentoDrawer({ id, onClose }: { id: number | null; onClose: () => void }) {
    // Guarda o último id para o conteúdo continuar visível durante a animação de saída.
    const ultimo = useRef<number | null>(null);
    if (id != null) ultimo.current = id;
    const atual = id ?? ultimo.current;

    const q = useQuery({
        queryKey: ['atendimento', atual],
        queryFn: async () => (await api.get<{ data: Atendimento }>(`/atendimentos/${atual}`)).data.data,
        enabled: atual != null,
    });

    return (
        <Drawer
            aberto={id != null}
            onClose={onClose}
            titulo={q.data ? `Atendimento · ${dataLonga(q.data.dataHora.slice(0, 10)).split(',')[1]?.trim() ?? ''}` : 'Atendimento'}
        >
            {q.isLoading || !q.data ? (
                q.isError ? (
                    <p role="alert" className="text-danger">
                        {msgErro(q.error)}
                    </p>
                ) : (
                    <div className="flex flex-col gap-4" aria-busy="true">
                        <Skeleton className="h-16 w-full rounded-2xl" />
                        <Skeleton className="h-64 w-full rounded-2xl" />
                        <Skeleton className="h-24 w-full rounded-2xl" />
                    </div>
                )
            ) : (
                <Conteudo key={q.data.id} a={q.data} onClose={onClose} />
            )}
        </Drawer>
    );
}

type Corpo = Partial<{ tipo: number; data: string; hora: string; status: Status; valor: number | null; metodoPagamento: Metodo | null; observacoes: string | null }>;

const ICONE_STATUS: Record<Status, typeof Check> = { Agendado: CalendarClock, Concluido: Check, Faltou: CalendarX2, Cancelado: CalendarX2 };

function Conteudo({ a, onClose }: { a: Atendimento; onClose: () => void }) {
    const { usuario } = useAuth();
    const qc = useQueryClient();
    const toast = useToast();
    const tipos = useTipos();

    const [valor, setValor] = useState<number | null>(a.valor);
    const [metodo, setMetodo] = useState<Metodo | null>(a.metodoPagamento);
    const [erroPag, setErroPag] = useState<string | null>(null);
    const [obs, setObs] = useState(a.observacoes ?? '');
    const [erroObs, setErroObs] = useState<string | null>(null);
    const [remarcar, setRemarcar] = useState(false);
    const [rTipo, setRTipo] = useState<number | null>(a.tipo?.codigo ?? null);
    const [rData, setRData] = useState(a.dataHora.slice(0, 10));
    const [rHora, setRHora] = useState(hora(a.dataHora));
    const [erroHora, setErroHora] = useState<string | undefined>();
    const [excluir, setExcluir] = useState(false);
    const [erroExcluir, setErroExcluir] = useState<string | null>(null);

    // AJAX: PUT /api/atendimentos/{id}. A resposta já é o atendimento atualizado.
    const atualizar = useMutation({
        mutationFn: async (corpo: Corpo) => (await api.put<{ data: Atendimento }>(`/atendimentos/${a.id}`, corpo)).data.data,
        onSuccess: (novo) => {
            qc.setQueryData(['atendimento', a.id], novo);
            invalidarAtendimentos(qc);
        },
    });

    // AJAX: DELETE /api/atendimentos/{id} — só aparece para Admin (o servidor também confere).
    const remover = useMutation({
        mutationFn: async () => api.delete(`/atendimentos/${a.id}`),
        onSuccess: () => {
            qc.removeQueries({ queryKey: ['atendimento', a.id] });
            invalidarAtendimentos(qc);
            setExcluir(false);
            toast('Atendimento excluído');
            onClose();
        },
        onError: (e) => setErroExcluir(msgErro(e)),
    });

    // "Concluído" e "Faltou" só depois que chegou a hora do atendimento (o servidor também confere).
    const aindaNaoAconteceu = new Date(a.dataHora) > new Date();
    const bloqueado = (s: Status) => aindaNaoAconteceu && (s === 'Concluido' || s === 'Faltou') && s !== a.status;

    const mudarStatus = (s: Status) => {
        if (s === a.status || bloqueado(s)) return;
        atualizar.mutate(
            { status: s },
            {
                onSuccess: () => toast(`Status alterado para ${STATUS_ROTULO[s]}`),
                onError: (e) => toast(errosDeValidacao(e).hora?.[0] ?? errosDeValidacao(e).status?.[0] ?? msgErro(e), 'erro'),
            },
        );
    };

    const salvarPagamento = (limpar = false) => {
        setErroPag(null);
        const v = limpar ? null : valor;
        const m = limpar ? null : metodo;
        // Regra (igual à do servidor): valor e forma de pagamento vão juntos, ou nenhum dos dois.
        if ((v == null) !== (m == null)) {
            setErroPag(v == null ? 'Informe o valor junto com a forma de pagamento.' : 'Escolha a forma de pagamento.');
            return;
        }
        atualizar.mutate(
            { valor: v, metodoPagamento: m },
            {
                onSuccess: () => {
                    if (limpar) {
                        setValor(null);
                        setMetodo(null);
                    }
                    toast(limpar ? 'Pagamento removido' : 'Pagamento registrado');
                },
                onError: (e) => {
                    const er = errosDeValidacao(e);
                    setErroPag(er.valor?.[0] ?? er.metodoPagamento?.[0] ?? msgErro(e));
                },
            },
        );
    };

    const salvarObs = () => {
        setErroObs(null);
        atualizar.mutate(
            { observacoes: obs.trim() || null },
            {
                onSuccess: () => toast('Observações salvas'),
                onError: (e) => setErroObs(errosDeValidacao(e).observacoes?.[0] ?? msgErro(e)),
            },
        );
    };

    const salvarRemarcacao = () => {
        setErroHora(undefined);
        if (!rTipo || !rData || !rHora) {
            setErroHora('Escolha o tipo, o dia e um horário livre.');
            return;
        }
        atualizar.mutate(
            { tipo: rTipo, data: rData, hora: rHora },
            {
                onSuccess: () => {
                    setRemarcar(false);
                    toast('Atendimento remarcado');
                },
                onError: (e) => {
                    const er = errosDeValidacao(e);
                    setErroHora(er.hora?.[0] ?? er.data?.[0] ?? er.tipo?.[0] ?? msgErro(e));
                },
            },
        );
    };

    const tipoTabela = tipos.data?.find((t) => t.codigo === a.tipo?.codigo);
    const inicio = hora(a.dataHora);
    const fim = a.fim ? hora(a.fim) : null;
    const tiposEscolha = (tipos.data ?? []).filter((t) => t.ativo || t.codigo === a.tipo?.codigo);

    return (
        <>
            {/* Paciente */}
            {a.paciente && (
                <div className="flex items-center gap-3.5 rounded-2xl bg-surface p-4 ring-1 ring-line ring-inset">
                    <Avatar nome={a.paciente.nome} tamanho="lg" />
                    <div className="min-w-0 flex-1">
                        <Link to={`/painel/pacientes/${a.paciente.id}`} onClick={onClose} className="group inline-flex max-w-full items-center gap-1.5 text-lg font-semibold tracking-tight hover:text-brand-ink">
                            <span className="truncate">{a.paciente.nome}</span>
                            <ExternalLink className="size-4 shrink-0 opacity-50 group-hover:opacity-100" aria-hidden="true" />
                        </Link>
                        {a.paciente.telefone && (
                            <p className="flex items-center gap-1.5 text-[13.5px] text-muted">
                                <Phone className="size-3.5" aria-hidden="true" /> {mascaraTelefone(a.paciente.telefone)}
                            </p>
                        )}
                    </div>
                    <StatusPill status={a.status} />
                </div>
            )}

            <KV
                itens={[
                    ['Data', <span className="first-letter:uppercase">{dataLonga(a.dataHora.slice(0, 10))}</span>],
                    ['Horário', <span className="tabular font-mono">{fim ? `${inicio} – ${fim}` : inicio}</span>],
                    ['Tipo', a.tipo?.nome ?? '—'],
                    ['Duração', a.tipo ? `${a.tipo.duracao} min` : '—'],
                    [
                        'Pagamento',
                        a.valor != null ? (
                            <Pill tom="pago">
                                {brl(a.valor)} · {a.metodoPagamento}
                            </Pill>
                        ) : a.pagamentoPendente ? (
                            <Pill tom="pendente">Pendente</Pill>
                        ) : (
                            <span className="text-muted">—</span>
                        ),
                    ],
                    ['Origem', a.origem === 'Site' ? 'Site (agendamento online)' : 'Clínica'],
                    ['Registrado por', a.registradoPor ?? '—'],
                    [
                        'Google Agenda',
                        a.google ? (
                            <Pill tom="brand">
                                <CalendarCheck2 className="size-3.5" aria-hidden="true" /> Sincronizado
                            </Pill>
                        ) : (
                            <Pill tom="neutro" ponto={false}>
                                Não sincronizado
                            </Pill>
                        ),
                    ],
                ]}
            />

            {/* Status */}
            <section className="flex flex-col gap-2.5" aria-label="Alterar status">
                <SecTitulo>Status</SecTitulo>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {STATUS.map((s) => {
                        const Ic = ICONE_STATUS[s];
                        const on = s === a.status;
                        return (
                            <button
                                key={s}
                                type="button"
                                aria-pressed={on}
                                disabled={atualizar.isPending || bloqueado(s)}
                                title={bloqueado(s) ? 'Disponível depois do horário do atendimento' : undefined}
                                onClick={() => mudarStatus(s)}
                                className={clsx(
                                    'flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl text-[13.5px] font-medium transition disabled:cursor-wait',
                                    bloqueado(s) && 'disabled:cursor-not-allowed disabled:opacity-45',
                                    on
                                        ? s === 'Agendado'
                                            ? 'bg-info-soft text-info ring-2 ring-info ring-inset'
                                            : s === 'Concluido'
                                              ? 'bg-ok-soft text-ok ring-2 ring-ok ring-inset'
                                              : 'bg-danger-soft text-danger ring-2 ring-danger ring-inset'
                                        : 'bg-surface ring-1 ring-line ring-inset hover:bg-surface-2',
                                )}
                            >
                                <Ic className="size-4" aria-hidden="true" /> {STATUS_ROTULO[s]}
                            </button>
                        );
                    })}
                </div>
                {aindaNaoAconteceu && a.status === 'Agendado' && (
                    <p className="text-[12.5px] text-ink-2">“Concluído” e “Faltou” ficam disponíveis a partir do horário do atendimento.</p>
                )}
            </section>

            {/* Pagamento */}
            <section className="flex flex-col gap-3" aria-label="Pagamento">
                <SecTitulo
                    acao={
                        tipoTabela?.valor != null && valor == null ? (
                            <button type="button" className="cursor-pointer text-[12.5px] font-medium text-brand-ink hover:underline" onClick={() => setValor(tipoTabela.valor)}>
                                Usar valor de tabela ({brl(tipoTabela.valor)})
                            </button>
                        ) : undefined
                    }
                >
                    Pagamento
                </SecTitulo>
                <Field label="Valor recebido">
                    {(p) => <MoneyInput {...p} value={valor} onChange={setValor} />}
                </Field>
                <div role="group" aria-label="Forma de pagamento" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {METODOS.map((m) => (
                        <button
                            key={m}
                            type="button"
                            aria-pressed={metodo === m}
                            onClick={() => setMetodo(metodo === m ? null : m)}
                            className={clsx(
                                'h-11 cursor-pointer rounded-xl text-[13.5px] font-medium transition',
                                metodo === m ? 'bg-brand-soft text-brand-ink ring-2 ring-brand ring-inset' : 'bg-surface ring-1 ring-line ring-inset hover:bg-surface-2',
                            )}
                        >
                            {m}
                        </button>
                    ))}
                </div>
                {erroPag && (
                    <p role="alert" className="text-[13px] text-danger">
                        {erroPag}
                    </p>
                )}
                <div className="flex flex-wrap justify-end gap-2">
                    {a.valor != null && (
                        <Button variante="subtle" tamanho="sm" onClick={() => salvarPagamento(true)} disabled={atualizar.isPending}>
                            Remover pagamento
                        </Button>
                    )}
                    <Button tamanho="sm" onClick={() => salvarPagamento()} carregando={atualizar.isPending && atualizar.variables?.valor !== undefined} disabled={valor === a.valor && metodo === a.metodoPagamento}>
                        Salvar pagamento
                    </Button>
                </div>
            </section>

            {/* Observações */}
            <section className="flex flex-col gap-2.5" aria-label="Observações">
                <SecTitulo>Observações</SecTitulo>
                <Field label="Anotações internas" erro={erroObs ?? undefined}>
                    {(p) => <Textarea {...p} value={obs} onChange={(e) => setObs(e.target.value)} maxLength={2000} rows={3} placeholder="Ex.: paciente pediu para confirmar por WhatsApp" />}
                </Field>
                <div className="flex justify-end">
                    <Button variante="ghost" tamanho="sm" onClick={salvarObs} disabled={obs.trim() === (a.observacoes ?? '').trim()} carregando={atualizar.isPending && atualizar.variables?.observacoes !== undefined}>
                        Salvar observações
                    </Button>
                </div>
            </section>

            {/* Remarcar */}
            <section className="flex flex-col gap-3" aria-label="Remarcar">
                <SecTitulo
                    acao={
                        <Button variante={remarcar ? 'subtle' : 'ghost'} tamanho="sm" onClick={() => setRemarcar(!remarcar)} aria-expanded={remarcar}>
                            <CalendarClock className="size-4" aria-hidden="true" /> {remarcar ? 'Fechar' : 'Remarcar'}
                        </Button>
                    }
                >
                    Data e tipo
                </SecTitulo>
                {remarcar && (
                    <div className="flex flex-col gap-4 rounded-2xl bg-surface-2/60 p-4">
                        <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de atendimento">
                            {tiposEscolha.map((t) => (
                                <Chip key={t.codigo} ativo={t.codigo === rTipo} onClick={() => setRTipo(t.codigo)}>
                                    {t.nome} <small className="font-mono opacity-70">{t.duracao}m</small>
                                </Chip>
                            ))}
                        </div>
                        <SlotPicker compacto tipo={rTipo} data={rData} hora={rHora} onData={setRData} onHora={setRHora} ignorar={a.id} erroHora={erroHora} />
                        <div className="flex justify-end">
                            <Button onClick={salvarRemarcacao} carregando={atualizar.isPending && atualizar.variables?.hora !== undefined} disabled={!rHora}>
                                Confirmar nova data
                            </Button>
                        </div>
                    </div>
                )}
            </section>

            {usuario?.admin && (
                <div className="mt-auto border-t border-line pt-4">
                    <Button
                        variante="danger"
                        tamanho="sm"
                        onClick={() => {
                            setErroExcluir(null);
                            setExcluir(true);
                        }}
                    >
                        <Trash2 className="size-4" aria-hidden="true" /> Excluir atendimento
                    </Button>
                </div>
            )}

            <ConfirmDialog
                aberto={excluir}
                onClose={() => setExcluir(false)}
                onConfirm={() => remover.mutate()}
                carregando={remover.isPending}
                erro={erroExcluir}
                titulo="Excluir atendimento?"
                mensagem={
                    <>
                        O atendimento de <b className="text-ink">{a.paciente?.nome}</b> em {dataLonga(a.dataHora.slice(0, 10))} às {inicio} será apagado
                        definitivamente. Para manter o histórico, prefira marcar como <b className="text-ink">Cancelado</b>.
                    </>
                }
            />
        </>
    );
}
