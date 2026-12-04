import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck2, CheckCircle2, ExternalLink, Info, ShieldCheck, Smartphone, Unplug } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../lib/api';
import { SoAdmin } from './components/SoAdmin';
import { Button } from './ui/Button';
import { ConfirmDialog } from './ui/Dialog';
import { Card, ErrorState, PageHeader, Pill, Skeleton } from './ui/Display';
import { useToast } from './ui/Toast';
import { dataHoraBR, msgErro } from './util';

type StatusGoogle = { configurado: boolean; conectado: boolean; email: string | null; conectadoEm: string | null };

/**
 * Integração com o Google Agenda (só Admin, pois liga a conta Google pessoal do dentista).
 * Conectar NÃO é AJAX: é um link normal para /google/conectar, porque o navegador
 * precisa sair do site, ir à tela de permissão do Google (OAuth) e voltar.
 */
export default function IntegracoesPage() {
    return (
        <SoAdmin>
            <Integracoes />
        </SoAdmin>
    );
}

function Integracoes() {
    const qc = useQueryClient();
    const toast = useToast();
    const [params, setParams] = useSearchParams();
    const [desconectar, setDesconectar] = useState(false);
    const avisado = useRef(false);

    // AJAX: GET /api/google
    const q = useQuery({
        queryKey: ['google'],
        queryFn: async () => (await api.get<StatusGoogle>('/google')).data,
    });

    // Volta do Google: /painel/integracoes?google=ok|erro|cancelado|sem-permissao (&enviados=N)
    useEffect(() => {
        const r = params.get('google');
        if (!r || avisado.current) return;
        avisado.current = true;
        const enviados = Number(params.get('enviados') ?? 0);
        if (r === 'ok')
            toast(enviados > 0 ? `Google Agenda conectado! ${enviados} atendimento${enviados > 1 ? 's' : ''} enviado${enviados > 1 ? 's' : ''} para a agenda.` : 'Google Agenda conectado!');
        else if (r === 'cancelado') toast('Conexão com o Google cancelada.', 'info');
        else if (r === 'sem-permissao') toast('O Google não liberou o acesso à agenda. Conecte de novo e marque a caixa de acesso ao Google Agenda.', 'erro');
        else toast('Não foi possível conectar ao Google. Tente de novo.', 'erro');
        setParams({}, { replace: true });
        qc.invalidateQueries({ queryKey: ['google'] });
    }, [params, setParams, toast, qc]);

    // AJAX: DELETE /api/google
    const remover = useMutation({
        mutationFn: () => api.delete('/google'),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['google'] });
            qc.invalidateQueries({ queryKey: ['usuarios'] });
            setDesconectar(false);
            toast('Google Agenda desconectado');
        },
        onError: (e) => toast(msgErro(e), 'erro'),
    });

    const s = q.data;

    return (
        <>
            <PageHeader titulo="Integrações" sub="Conecte serviços externos ao painel da clínica." />

            <Card className="flex flex-col gap-5 p-6">
                <div className="flex flex-wrap items-start gap-4">
                    <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-ink">
                        <CalendarCheck2 className="size-6" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <h2 className="text-lg font-semibold">Google Agenda</h2>
                        <p className="text-[14px] text-ink-2">Cada atendimento marcado (pelo painel ou pelo site) aparece automaticamente na sua Agenda do Google — inclusive no celular.</p>
                    </div>
                    {s && (s.conectado ? <Pill tom="concluido">Conectado</Pill> : s.configurado ? <Pill tom="neutro">Não conectado</Pill> : <Pill tom="pendente">Não configurado</Pill>)}
                </div>

                <ul className="grid gap-3 text-[13.5px] text-ink-2 sm:grid-cols-3">
                    <li className="flex gap-2.5 rounded-2xl bg-surface-2/70 p-3.5">
                        <Smartphone className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden="true" />
                        Lembretes no celular, sem precisar abrir o painel.
                    </li>
                    <li className="flex gap-2.5 rounded-2xl bg-surface-2/70 p-3.5">
                        <CalendarCheck2 className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden="true" />
                        Remarcações e cancelamentos são atualizados no Google.
                    </li>
                    <li className="flex gap-2.5 rounded-2xl bg-surface-2/70 p-3.5">
                        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden="true" />
                        LGPD: só o primeiro nome do paciente e o tipo de atendimento são enviados ao Google.
                    </li>
                </ul>

                {q.isLoading ? (
                    <Skeleton className="h-16 rounded-2xl" />
                ) : q.isError ? (
                    <ErrorState mensagem={msgErro(q.error)} onRetry={() => q.refetch()} />
                ) : !s?.configurado ? (
                    <div className="flex gap-3 rounded-2xl bg-warn-soft px-4 py-3.5 text-sm">
                        <Info className="mt-0.5 size-[18px] shrink-0 text-warn" aria-hidden="true" />
                        <div className="flex flex-col gap-1">
                            <b className="font-semibold text-warn">Integração ainda não configurada no servidor</b>
                            <p className="text-ink-2">
                                O administrador do servidor precisa criar as credenciais OAuth no Google Cloud Console e definir as variáveis de ambiente{' '}
                                <code className="rounded bg-surface px-1 font-mono text-[12.5px]">GOOGLE_CLIENT_ID</code> e{' '}
                                <code className="rounded bg-surface px-1 font-mono text-[12.5px]">GOOGLE_CLIENT_SECRET</code> (no arquivo .env). Esses valores são secretos e nunca
                                ficam no navegador.
                            </p>
                        </div>
                    </div>
                ) : s.conectado ? (
                    <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-ok-soft px-4 py-3.5">
                        <CheckCircle2 className="size-5 shrink-0 text-ok" aria-hidden="true" />
                        <div className="min-w-0 flex-1 text-sm">
                            <p className="font-semibold">Conectado como {s.email ?? 'conta Google'}</p>
                            {s.conectadoEm && <p className="text-ink-2">Desde {dataHoraBR(s.conectadoEm)}</p>}
                        </div>
                        <Button variante="ghost" onClick={() => setDesconectar(true)}>
                            <Unplug className="size-4" aria-hidden="true" /> Desconectar
                        </Button>
                    </div>
                ) : (
                    <div className="flex flex-wrap items-center gap-4">
                        {/* Link normal (navegação de página inteira), não AJAX: o OAuth do Google exige redirecionamento. */}
                        <a
                            href="/google/conectar"
                            className="inline-flex h-11 items-center gap-2 rounded-full bg-btn px-5 text-sm font-medium text-on-btn shadow-soft transition hover:brightness-110"
                        >
                            <ExternalLink className="size-4" aria-hidden="true" /> Conectar Google Agenda
                        </a>
                        <p className="text-[13px] text-muted">Você será levado ao Google para autorizar e depois voltará para esta tela.</p>
                    </div>
                )}
            </Card>

            <ConfirmDialog
                aberto={desconectar}
                onClose={() => setDesconectar(false)}
                onConfirm={() => remover.mutate()}
                carregando={remover.isPending}
                titulo="Desconectar o Google Agenda?"
                confirmar="Desconectar"
                mensagem="Novos atendimentos deixarão de aparecer na sua Agenda do Google. Os eventos já criados continuam lá."
            />
        </>
    );
}
