import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Check, Eye, EyeOff, Pencil, Trash2, UserCog, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Usuario } from '../lib/types';
import { SoAdmin } from './components/SoAdmin';
import { Button } from './ui/Button';
import { ConfirmDialog, Modal } from './ui/Dialog';
import { Avatar, EmptyState, ErrorState, PageHeader, Pill } from './ui/Display';
import { Field, Input, Segmented, Switch } from './ui/Form';
import { LinhasSkeleton, LinhaVazia, Tabela, Td, Th } from './ui/Table';
import { useToast } from './ui/Toast';
import { aplicarErrosServidor, dataHoraBR, tempoRelativo, msgErro } from './util';

/*
 * CRUD de usuários da equipe — só Admin.
 * Quem pode criar contas e dar perfil de administrador precisa ser restrito:
 * por isso o menu esconde esta tela da Recepção e o servidor responde 403 se ela tentar.
 */

/** Regras da senha (iguais às do servidor: Password::defaults()). */
const REGRAS: [string, (s: string) => boolean][] = [
    ['Pelo menos 10 caracteres', (s) => s.length >= 10],
    ['Uma letra maiúscula', (s) => /[A-Z]/.test(s)],
    ['Uma letra minúscula', (s) => /[a-z]/.test(s)],
    ['Um número', (s) => /\d/.test(s)],
    ['Um símbolo (!@#$…)', (s) => /[^A-Za-z0-9]/.test(s)],
];

function criarSchema(criando: boolean) {
    return z.object({
        nome: z.string().trim().min(3, 'Informe o nome.').max(100),
        login: z
            .string()
            .trim()
            .min(3, 'Mínimo de 3 caracteres.')
            .max(40)
            .regex(/^[a-z0-9._-]+$/, 'Use só letras minúsculas, números, ponto, hífen ou sublinhado.'),
        email: z.union([z.literal(''), z.email('E-mail inválido.')]),
        perfil: z.enum(['Admin', 'Recepcao']),
        ativo: z.boolean(),
        senha: z.string().refine((s) => (!criando && s === '') || REGRAS.every(([, f]) => f(s)), criando ? 'A senha não atende aos requisitos.' : 'A senha não atende aos requisitos (ou deixe em branco).'),
    });
}
type Dados = z.infer<ReturnType<typeof criarSchema>>;

export default function UsuariosPage() {
    return (
        <SoAdmin>
            <Usuarios />
        </SoAdmin>
    );
}

function Usuarios() {
    const { usuario: eu } = useAuth();
    const qc = useQueryClient();
    const toast = useToast();
    const [form, setForm] = useState<{ aberto: boolean; u?: Usuario }>({ aberto: false });
    const [excluir, setExcluir] = useState<Usuario | null>(null);
    const [erroExcluir, setErroExcluir] = useState<string | null>(null);

    // AJAX: GET /api/usuarios
    const q = useQuery({
        queryKey: ['usuarios'],
        queryFn: async () => (await api.get<{ data: Usuario[] }>('/usuarios')).data.data,
    });

    // AJAX: DELETE /api/usuarios/{id}. 409 = é você mesmo ou já registrou atendimentos.
    const remover = useMutation({
        mutationFn: (u: Usuario) => api.delete(`/usuarios/${u.id}`),
        onSuccess: (_r, u) => {
            qc.invalidateQueries({ queryKey: ['usuarios'] });
            setExcluir(null);
            toast(`Usuário ${u.login} excluído`);
        },
        onError: (e) => setErroExcluir(msgErro(e)),
    });

    const lista = q.data ?? [];

    return (
        <>
            <PageHeader
                titulo="Usuários"
                sub="Quem da equipe pode entrar no painel e com qual perfil."
                acoes={
                    <Button onClick={() => setForm({ aberto: true })}>
                        <UserPlus className="size-4" aria-hidden="true" /> Novo usuário
                    </Button>
                }
            />

            {q.isError ? (
                <ErrorState mensagem={msgErro(q.error)} onRetry={() => q.refetch()} />
            ) : (
                <Tabela label="Usuários" minW="min-w-[900px]">
                    <thead>
                        <tr>
                            <Th>Nome</Th>
                            <Th>Login</Th>
                            <Th>Perfil</Th>
                            <Th>Situação</Th>
                            <Th>Último acesso</Th>
                            <Th>Google</Th>
                            <Th direita>
                                <span className="sr-only">Ações</span>
                            </Th>
                        </tr>
                    </thead>
                    <tbody>
                        {q.isLoading ? (
                            <LinhasSkeleton colunas={7} linhas={3} />
                        ) : lista.length === 0 ? (
                            <LinhaVazia colunas={7}>
                                <EmptyState icone={UserCog} titulo="Nenhum usuário" />
                            </LinhaVazia>
                        ) : (
                            lista.map((u) => (
                                <tr key={u.id} className={clsx('transition-colors hover:bg-surface-2 [&:last-child>td]:border-b-0', !u.ativo && 'opacity-60')}>
                                    <Td>
                                        <span className="flex items-center gap-3">
                                            <Avatar nome={u.nome} tamanho="sm" />
                                            <span className="min-w-0">
                                                <span className="block font-medium">
                                                    {u.nome} {u.id === eu?.id && <span className="text-xs font-normal text-muted">(você)</span>}
                                                </span>
                                                {u.email && <small className="block text-xs text-muted">{u.email}</small>}
                                            </span>
                                        </span>
                                    </Td>
                                    <Td className="font-mono text-[13px]">{u.login}</Td>
                                    <Td>{u.perfil === 'Admin' ? <Pill tom="brand">Administrador</Pill> : <Pill tom="info">Recepção</Pill>}</Td>
                                    <Td>{u.ativo ? <Pill tom="concluido">Ativo</Pill> : <Pill tom="neutro">Desativado</Pill>}</Td>
                                    <Td className="whitespace-nowrap text-ink-2" title={dataHoraBR(u.ultimoLogin)}>
                                        {u.ultimoLogin ? tempoRelativo(u.ultimoLogin) : 'Nunca'}
                                    </Td>
                                    <Td>{u.googleConectado ? <Pill tom="brand">Conectado</Pill> : <span className="text-muted">—</span>}</Td>
                                    <Td direita className="whitespace-nowrap">
                                        <Button variante="subtle" tamanho="icon" onClick={() => setForm({ aberto: true, u })} aria-label={`Editar ${u.nome}`}>
                                            <Pencil className="size-4" />
                                        </Button>
                                        {u.id !== eu?.id && (
                                            <Button
                                                variante="subtle"
                                                tamanho="icon"
                                                className="hover:text-danger"
                                                onClick={() => {
                                                    setErroExcluir(null);
                                                    setExcluir(u);
                                                }}
                                                aria-label={`Excluir ${u.nome}`}
                                            >
                                                <Trash2 className="size-4" />
                                            </Button>
                                        )}
                                    </Td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </Tabela>
            )}

            <Modal aberto={form.aberto} onClose={() => setForm({ ...form, aberto: false })} titulo={form.u ? 'Editar usuário' : 'Novo usuário'} largura="max-w-[600px]">
                <UsuarioForm u={form.u} eu={form.u?.id === eu?.id} onFechar={() => setForm({ ...form, aberto: false })} />
            </Modal>

            <ConfirmDialog
                aberto={!!excluir}
                onClose={() => setExcluir(null)}
                onConfirm={() => excluir && remover.mutate(excluir)}
                carregando={remover.isPending}
                erro={erroExcluir}
                titulo="Excluir usuário?"
                mensagem={
                    <>
                        A conta <b className="text-ink">{excluir?.login}</b> ({excluir?.nome}) será excluída. Se ela já registrou atendimentos, o sistema não deixa excluir — nesse caso,
                        desative a conta.
                    </>
                }
            />
        </>
    );
}

function UsuarioForm({ u, eu, onFechar }: { u?: Usuario; eu: boolean; onFechar: () => void }) {
    const criando = !u;
    const qc = useQueryClient();
    const toast = useToast();
    const [verSenha, setVerSenha] = useState(false);
    const [erroGeral, setErroGeral] = useState<string | null>(null);
    const {
        register,
        control,
        handleSubmit,
        setError,
        formState: { errors },
    } = useForm<Dados>({
        resolver: zodResolver(criarSchema(criando)),
        defaultValues: { nome: u?.nome ?? '', login: u?.login ?? '', email: u?.email ?? '', perfil: u?.perfil ?? 'Recepcao', ativo: u?.ativo ?? true, senha: '' },
    });
    const senha = useWatch({ control, name: 'senha' });

    // AJAX: POST /api/usuarios ou PUT /api/usuarios/{id}. Senha vazia na edição = mantém a atual.
    const salvar = useMutation({
        mutationFn: (d: Dados) => {
            const corpo = { nome: d.nome.trim(), login: d.login.trim(), email: d.email.trim() || null, perfil: d.perfil, ativo: d.ativo, ...(d.senha ? { senha: d.senha } : {}) };
            return u ? api.put(`/usuarios/${u.id}`, corpo) : api.post('/usuarios', corpo);
        },
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['usuarios'] });
            if (eu) qc.invalidateQueries({ queryKey: ['me'] });
            toast(criando ? 'Usuário criado' : 'Usuário salvo');
            onFechar();
        },
        onError: (e) => setErroGeral(aplicarErrosServidor(e, setError, ['nome', 'login', 'email', 'perfil', 'ativo', 'senha'])),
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
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nome" erro={errors.nome?.message} className="sm:col-span-2">
                    {(a) => <Input {...a} {...register('nome')} autoComplete="off" data-autofocus />}
                </Field>
                <Field label="Login" erro={errors.login?.message} dica="Minúsculas, sem espaços (ex.: ana.souza)">
                    {(a) => <Input {...a} {...register('login')} autoComplete="off" autoCapitalize="none" spellCheck={false} />}
                </Field>
                <Field label="E-mail" erro={errors.email?.message} opcional>
                    {(a) => <Input {...a} {...register('email')} type="email" autoComplete="off" />}
                </Field>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-surface px-4 py-3 ring-1 ring-line ring-inset">
                <div className="flex flex-col gap-1.5">
                    <span className="text-[13px] font-medium text-ink-2" id="perfil-rot">
                        Perfil
                    </span>
                    <Controller
                        control={control}
                        name="perfil"
                        render={({ field }) => (
                            <Segmented
                                label="Perfil"
                                valor={field.value}
                                onChange={field.onChange}
                                opcoes={[
                                    { valor: 'Recepcao', rotulo: 'Recepção' },
                                    { valor: 'Admin', rotulo: 'Administrador' },
                                ]}
                            />
                        )}
                    />
                </div>
                <Controller
                    control={control}
                    name="ativo"
                    render={({ field }) => (
                        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                            <Switch checked={field.value} onChange={field.onChange} label="Conta ativa" disabled={eu} />
                            <span aria-hidden="true">Conta ativa</span>
                        </label>
                    )}
                />
                {(errors.perfil?.message || errors.ativo?.message) && (
                    <p role="alert" className="w-full text-[12.5px] text-danger">
                        {errors.perfil?.message ?? errors.ativo?.message}
                    </p>
                )}
                {eu && <p className="w-full text-[12.5px] text-muted">Você não pode tirar seu próprio acesso de administrador.</p>}
            </div>

            <Field label={criando ? 'Senha' : 'Nova senha'} erro={errors.senha?.message} dica={criando ? undefined : 'Deixe em branco para manter a senha atual.'}>
                {(a) => (
                    <div className="relative">
                        <Input {...a} {...register('senha')} type={verSenha ? 'text' : 'password'} autoComplete="new-password" className="pr-12" />
                        <button
                            type="button"
                            onClick={() => setVerSenha(!verSenha)}
                            className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted hover:bg-surface-2"
                            aria-label={verSenha ? 'Ocultar senha' : 'Mostrar senha'}
                        >
                            {verSenha ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                    </div>
                )}
            </Field>
            {(criando || senha) && (
                <ul className="grid gap-1 text-[12.5px] sm:grid-cols-2" aria-label="Requisitos da senha">
                    {REGRAS.map(([r, f]) => {
                        const ok = f(senha);
                        return (
                            <li key={r} className={clsx('flex items-center gap-1.5 transition-colors', ok ? 'text-ok' : 'text-muted')}>
                                {ok ? <Check className="size-3.5" aria-hidden="true" /> : <X className="size-3.5" aria-hidden="true" />}
                                {r}
                                <span className="sr-only">{ok ? '(atendido)' : '(pendente)'}</span>
                            </li>
                        );
                    })}
                </ul>
            )}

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
                    {criando ? 'Criar usuário' : 'Salvar alterações'}
                </Button>
            </div>
        </form>
    );
}
