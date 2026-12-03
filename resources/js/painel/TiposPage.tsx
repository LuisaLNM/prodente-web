import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Lock, Pencil, Plus, Stethoscope, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { brl } from '../lib/format';
import type { Tipo } from '../lib/types';
import { Button } from './ui/Button';
import { ConfirmDialog, Modal } from './ui/Dialog';
import { EmptyState, ErrorState, PageHeader, Pill } from './ui/Display';
import { Field, Input, MoneyInput, Select, Switch, Textarea } from './ui/Form';
import { LinhasSkeleton, LinhaVazia, Tabela, Td, Th } from './ui/Table';
import { useToast } from './ui/Toast';
import { aplicarErrosServidor, useTipos, msgErro } from './util';

/*
 * CRUD de tipos de atendimento (consulta, limpeza, canal…).
 * Todos podem ver; só o Admin cria/edita/exclui — por isso a Recepção vê a tabela
 * sem botões (e o servidor recusa com 403 se alguém tentar pela API).
 */

const DURACOES = Array.from({ length: 16 }, (_, i) => (i + 1) * 15); // 15, 30, … 240

const schema = z.object({
    nome: z.string().trim().min(2, 'Informe o nome.').max(60, 'Máximo de 60 caracteres.'),
    duracao: z.number().int().min(15).max(240),
    valor: z.number().min(0).max(100000, 'Valor muito alto.').nullable(),
    descricao: z.string().max(255, 'Máximo de 255 caracteres.'),
    ativo: z.boolean(),
});
type Dados = z.infer<typeof schema>;

const duracaoTxt = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);

export default function TiposPage() {
    const { usuario } = useAuth();
    const admin = !!usuario?.admin;
    const q = useTipos();
    const qc = useQueryClient();
    const toast = useToast();
    const [form, setForm] = useState<{ aberto: boolean; tipo?: Tipo }>({ aberto: false });
    const [excluir, setExcluir] = useState<Tipo | null>(null);
    const [erroExcluir, setErroExcluir] = useState<string | null>(null);

    // AJAX: PUT /api/tipos/{codigo} só trocando "ativo" (o servidor exige os outros campos também).
    const alternar = useMutation({
        mutationFn: (t: Tipo) => api.put(`/tipos/${t.codigo}`, { nome: t.nome, duracao: t.duracao, descricao: t.descricao, valor: t.valor, ativo: !t.ativo }),
        onSuccess: (_r, t) => {
            qc.invalidateQueries({ queryKey: ['tipos'] });
            toast(t.ativo ? `“${t.nome}” desativado` : `“${t.nome}” ativado`);
        },
        onError: (e) => toast(msgErro(e), 'erro'),
    });

    // AJAX: DELETE /api/tipos/{codigo}. 409 = já foi usado em atendimentos (sugere desativar).
    const remover = useMutation({
        mutationFn: (t: Tipo) => api.delete(`/tipos/${t.codigo}`),
        onSuccess: (_r, t) => {
            qc.invalidateQueries({ queryKey: ['tipos'] });
            setExcluir(null);
            toast(`Tipo “${t.nome}” excluído`);
        },
        onError: (e) => setErroExcluir(msgErro(e)),
    });

    const lista = q.data ?? [];
    const colunas = admin ? 6 : 5;

    return (
        <>
            <PageHeader
                titulo="Tipos de atendimento"
                sub="Duração e valor de tabela de cada serviço. Os tipos ativos aparecem no agendamento do site."
                acoes={
                    admin ? (
                        <Button onClick={() => setForm({ aberto: true })}>
                            <Plus className="size-4" aria-hidden="true" /> Novo tipo
                        </Button>
                    ) : (
                        <Pill tom="neutro" ponto={false}>
                            <Lock className="size-3.5" aria-hidden="true" /> Somente leitura
                        </Pill>
                    )
                }
            />

            {q.isError ? (
                <ErrorState mensagem={msgErro(q.error)} onRetry={() => q.refetch()} />
            ) : (
                <Tabela label="Tipos de atendimento">
                    <thead>
                        <tr>
                            <Th>Nome</Th>
                            <Th>Duração</Th>
                            <Th direita>Valor</Th>
                            <Th>Descrição</Th>
                            <Th>Ativo</Th>
                            {admin && (
                                <Th direita>
                                    <span className="sr-only">Ações</span>
                                </Th>
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {q.isLoading ? (
                            <LinhasSkeleton colunas={colunas} linhas={4} />
                        ) : lista.length === 0 ? (
                            <LinhaVazia colunas={colunas}>
                                <EmptyState icone={Stethoscope} titulo="Nenhum tipo cadastrado" />
                            </LinhaVazia>
                        ) : (
                            lista.map((t) => (
                                <tr key={t.codigo} className="transition-colors hover:bg-surface-2 [&:last-child>td]:border-b-0">
                                    <Td className="font-medium">{t.nome}</Td>
                                    <Td className="whitespace-nowrap text-ink-2">{duracaoTxt(t.duracao)}</Td>
                                    <Td direita className="tabular whitespace-nowrap">
                                        {brl(t.valor)}
                                    </Td>
                                    <Td className="max-w-[320px] text-[13.5px] text-ink-2">
                                        <span className="line-clamp-2">{t.descricao || '—'}</span>
                                    </Td>
                                    <Td>
                                        {admin ? (
                                            <Switch checked={t.ativo} onChange={() => alternar.mutate(t)} disabled={alternar.isPending} label={`${t.nome} ativo`} />
                                        ) : t.ativo ? (
                                            <Pill tom="concluido">Ativo</Pill>
                                        ) : (
                                            <Pill tom="neutro">Inativo</Pill>
                                        )}
                                    </Td>
                                    {admin && (
                                        <Td direita className="whitespace-nowrap">
                                            <Button variante="subtle" tamanho="icon" onClick={() => setForm({ aberto: true, tipo: t })} aria-label={`Editar ${t.nome}`}>
                                                <Pencil className="size-4" />
                                            </Button>
                                            <Button
                                                variante="subtle"
                                                tamanho="icon"
                                                className="hover:text-danger"
                                                onClick={() => {
                                                    setErroExcluir(null);
                                                    setExcluir(t);
                                                }}
                                                aria-label={`Excluir ${t.nome}`}
                                            >
                                                <Trash2 className="size-4" />
                                            </Button>
                                        </Td>
                                    )}
                                </tr>
                            ))
                        )}
                    </tbody>
                </Tabela>
            )}

            {admin && (
                <Modal aberto={form.aberto} onClose={() => setForm({ aberto: false, tipo: form.tipo })} titulo={form.tipo ? 'Editar tipo de atendimento' : 'Novo tipo de atendimento'} largura="max-w-[560px]">
                    <TipoForm key={form.tipo?.codigo ?? 'novo'} tipo={form.tipo} onFechar={() => setForm({ aberto: false, tipo: form.tipo })} />
                </Modal>
            )}

            <ConfirmDialog
                aberto={!!excluir}
                onClose={() => setExcluir(null)}
                onConfirm={() => excluir && remover.mutate(excluir)}
                carregando={remover.isPending}
                erro={erroExcluir}
                titulo="Excluir tipo de atendimento?"
                mensagem={
                    <>
                        O tipo <b className="text-ink">{excluir?.nome}</b> será excluído. Se ele já foi usado em algum atendimento, o sistema não deixa excluir — nesse caso, desative-o
                        pelo interruptor “Ativo”.
                    </>
                }
            />
        </>
    );
}

function TipoForm({ tipo, onFechar }: { tipo?: Tipo; onFechar: () => void }) {
    const qc = useQueryClient();
    const toast = useToast();
    const [erroGeral, setErroGeral] = useState<string | null>(null);
    const {
        register,
        control,
        handleSubmit,
        setError,
        formState: { errors },
    } = useForm<Dados>({
        resolver: zodResolver(schema),
        defaultValues: { nome: tipo?.nome ?? '', duracao: tipo?.duracao ?? 30, valor: tipo?.valor ?? null, descricao: tipo?.descricao ?? '', ativo: tipo?.ativo ?? true },
    });

    // AJAX: POST /api/tipos (novo) ou PUT /api/tipos/{codigo} (editar)
    const salvar = useMutation({
        mutationFn: (d: Dados) => {
            const corpo = { ...d, nome: d.nome.trim(), descricao: d.descricao.trim() || null };
            return tipo ? api.put(`/tipos/${tipo.codigo}`, corpo) : api.post('/tipos', corpo);
        },
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['tipos'] });
            toast(tipo ? 'Tipo de atendimento salvo' : 'Tipo de atendimento criado');
            onFechar();
        },
        onError: (e) => setErroGeral(aplicarErrosServidor(e, setError, ['nome', 'duracao', 'valor', 'descricao', 'ativo'])),
    });

    return (
        <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={handleSubmit((d) => {
                setErroGeral(null);
                salvar.mutate(d);
            })}
        >
            <Field label="Nome" erro={errors.nome?.message}>
                {(a) => <Input {...a} {...register('nome')} placeholder="Ex.: Limpeza" data-autofocus />}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Duração" erro={errors.duracao?.message}>
                    {(a) => (
                        <Select {...a} {...register('duracao', { valueAsNumber: true })}>
                            {DURACOES.map((m) => (
                                <option key={m} value={m}>
                                    {duracaoTxt(m)}
                                </option>
                            ))}
                        </Select>
                    )}
                </Field>
                <Field label="Valor de tabela" erro={errors.valor?.message} opcional>
                    {(a) => <Controller control={control} name="valor" render={({ field }) => <MoneyInput {...a} value={field.value} onChange={field.onChange} onBlur={field.onBlur} />} />}
                </Field>
            </div>
            <Field label="Descrição" erro={errors.descricao?.message} opcional dica="Aparece para o paciente no agendamento online.">
                {(a) => <Textarea {...a} {...register('descricao')} rows={3} maxLength={255} />}
            </Field>
            <Controller
                control={control}
                name="ativo"
                render={({ field }) => (
                    <div className="flex items-center justify-between gap-4 rounded-2xl bg-surface px-4 py-3 ring-1 ring-line ring-inset">
                        <div>
                            <p className="text-sm font-medium">Ativo</p>
                            <p className="text-[12.5px] text-muted">Tipos inativos não aparecem para novos agendamentos.</p>
                        </div>
                        <Switch checked={field.value} onChange={field.onChange} label="Tipo ativo" />
                    </div>
                )}
            />
            {erroGeral && (
                <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
                    {erroGeral}
                </p>
            )}
            <div className="flex justify-end gap-2.5 pt-1">
                <Button variante="ghost" onClick={onFechar}>
                    Cancelar
                </Button>
                <Button type="submit" carregando={salvar.isPending}>
                    {tipo ? 'Salvar alterações' : 'Criar tipo'}
                </Button>
            </div>
        </form>
    );
}
