import { useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import clsx from 'clsx';
import { CalendarDays, CalendarPlus, ClipboardList, LayoutGrid, LogOut, Plug, ShieldCheck, Stethoscope, UserCog, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Logo, Simbolo } from '../lib/Logo';
import { BuscaGlobal } from './components/BuscaGlobal';
import { PainelProvider, usePainel } from './PainelContext';
import { Button } from './ui/Button';
import { Avatar, Skeleton } from './ui/Display';
import { ToastProvider } from './ui/Toast';

/*
 * Moldura do painel: menu lateral + barra superior + conteúdo da página (<Outlet/>).
 * Também é o "porteiro": sem login, manda para /painel/login.
 * (O servidor protege de verdade; aqui é só para não mostrar telas vazias.)
 */

const NAV = [
    { to: '/painel', rotulo: 'Início', icone: LayoutGrid, fim: true },
    { to: '/painel/agenda', rotulo: 'Agenda', icone: CalendarDays },
    { to: '/painel/atendimentos', rotulo: 'Atendimentos', icone: ClipboardList },
    { to: '/painel/pacientes', rotulo: 'Pacientes', icone: Users },
    { to: '/painel/tipos', rotulo: 'Tipos de atendimento', icone: Stethoscope },
];
// Só para o perfil Admin (a API também recusa com 403 se a Recepção tentar).
const NAV_ADMIN = [
    { to: '/painel/usuarios', rotulo: 'Usuários', icone: UserCog },
    { to: '/painel/integracoes', rotulo: 'Integrações', icone: Plug },
    { to: '/painel/auditoria', rotulo: 'Auditoria', icone: ShieldCheck },
];

const TITULOS: [RegExp, string][] = [
    [/^\/painel\/?$/, 'Início'],
    [/^\/painel\/agenda/, 'Agenda'],
    [/^\/painel\/atendimentos/, 'Atendimentos'],
    [/^\/painel\/pacientes\/.+/, 'Ficha do paciente'],
    [/^\/painel\/pacientes/, 'Pacientes'],
    [/^\/painel\/tipos/, 'Tipos de atendimento'],
    [/^\/painel\/usuarios/, 'Usuários'],
    [/^\/painel\/integracoes/, 'Integrações'],
    [/^\/painel\/auditoria/, 'Auditoria'],
];

export default function PainelLayout() {
    const { usuario, carregando } = useAuth();
    const loc = useLocation();
    const qc = useQueryClient();

    // Se a sessão expirar (qualquer resposta 401), volta para o login.
    useEffect(() => {
        const id = api.interceptors.response.use(undefined, (e) => {
            if (e instanceof AxiosError && e.response?.status === 401 && !String(e.config?.url).includes('/me')) {
                qc.setQueryData(['me'], null);
            }
            return Promise.reject(e);
        });
        return () => api.interceptors.response.eject(id);
    }, [qc]);

    if (carregando) return <EsqueletoPainel />;
    if (!usuario) return <Navigate to={`/painel/login?voltar=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;

    return (
        <ToastProvider>
            <PainelProvider>
                <Moldura />
            </PainelProvider>
        </ToastProvider>
    );
}

function Moldura() {
    const { usuario, sair } = useAuth();
    const { novoAgendamento } = usePainel();
    const loc = useLocation();
    const [saindo, setSaindo] = useState(false);
    const titulo = TITULOS.find(([r]) => r.test(loc.pathname))?.[1] ?? 'Painel';
    const itens = usuario?.admin ? [...NAV, ...NAV_ADMIN] : NAV;

    useEffect(() => {
        document.title = `${titulo} · Painel Prodente`;
    }, [titulo]);

    // Logout: AJAX POST /api/logout (encerra a sessão no servidor) e limpa o cache de dados.
    // Depois recarrega a página inteira no login: garante que nada do usuário anterior
    // (dados de pacientes) fique na memória do navegador.
    const fazerLogout = async () => {
        setSaindo(true);
        await sair();
        window.location.replace('/painel/login');
    };

    const linkCls = ({ isActive }: { isActive: boolean }) =>
        clsx(
            'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-medium whitespace-nowrap transition-colors duration-200',
            'max-[900px]:px-2.5 max-[900px]:py-2 max-[900px]:text-[13.5px]',
            isActive ? 'bg-brand-soft text-brand-ink' : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
        );

    return (
        <div className="grid min-h-dvh min-[901px]:grid-cols-[248px_minmax(0,1fr)]">
            <a href="#conteudo" className="sr-only z-[200] rounded-full bg-btn px-4 py-2 text-on-btn focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
                Pular para o conteúdo
            </a>

            {/* Menu lateral (no celular vira uma faixa horizontal no topo) */}
            <aside className="sticky top-0 z-[35] flex items-center gap-1.5 overflow-x-auto border-b border-line bg-surface px-3 py-2 min-[901px]:h-dvh min-[901px]:flex-col min-[901px]:items-stretch min-[901px]:gap-1.5 min-[901px]:overflow-visible min-[901px]:border-r min-[901px]:border-b-0 min-[901px]:px-3.5 min-[901px]:py-5">
                <NavLink to="/painel" className="shrink-0 rounded-xl px-1 min-[901px]:px-2 min-[901px]:pb-5" aria-label="Prodente — início do painel">
                    <span className="hidden min-[901px]:block">
                        <Logo />
                    </span>
                    <Simbolo className="size-8 text-brand-ink min-[901px]:hidden" />
                </NavLink>
                <nav aria-label="Menu do painel" className="flex gap-0.5 min-[901px]:flex-col">
                    {itens.map((n, i) => (
                        <div key={n.to} className="contents">
                            {usuario?.admin && i === NAV.length && (
                                <span className="mt-4 mb-1 hidden px-3 text-[11px] font-semibold tracking-[.1em] text-muted uppercase min-[901px]:block">Administração</span>
                            )}
                            <NavLink to={n.to} end={'fim' in n} className={linkCls}>
                                <n.icone className="size-[18px] shrink-0" aria-hidden="true" />
                                {n.rotulo}
                            </NavLink>
                        </div>
                    ))}
                </nav>
                <button type="button" onClick={fazerLogout} className="ml-auto grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-ink-2 hover:bg-surface-2 min-[901px]:hidden" aria-label="Sair">
                    <LogOut className="size-[18px]" />
                </button>

                <div className="mt-auto hidden items-center gap-2.5 rounded-2xl bg-surface-2 p-3 min-[901px]:flex">
                    <Avatar nome={usuario?.nome ?? '?'} />
                    <div className="min-w-0 flex-1 text-[13px] leading-tight">
                        <b className="block truncate font-semibold">{usuario?.nome}</b>
                        <span className="text-muted">{usuario?.perfil === 'Admin' ? 'Administrador' : 'Recepção'}</span>
                    </div>
                    <Button variante="subtle" tamanho="icon" onClick={fazerLogout} carregando={saindo} aria-label="Sair do painel" title="Sair">
                        {!saindo && <LogOut className="size-[18px]" />}
                    </Button>
                </div>
            </aside>

            <div className="flex min-w-0 flex-col">
                {/* Barra superior "de vidro" */}
                <header className="sticky top-[53px] z-30 flex items-center gap-3 border-b border-line bg-glass px-4 py-2.5 backdrop-blur-xl min-[901px]:top-0 min-[901px]:px-7 min-[901px]:py-3.5">
                    <p className="hidden shrink-0 text-sm font-semibold text-ink-2 lg:block lg:w-40 lg:truncate" aria-hidden="true">
                        {titulo}
                    </p>
                    <BuscaGlobal />
                    <Button onClick={() => novoAgendamento()} className="ml-auto" aria-label="Novo agendamento">
                        <CalendarPlus className="size-[18px]" aria-hidden="true" />
                        <span className="max-sm:hidden">Novo agendamento</span>
                    </Button>
                </header>

                <main id="conteudo" tabIndex={-1} className="flex min-w-0 flex-col gap-5 p-4 outline-none sm:p-7">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}

function EsqueletoPainel() {
    return (
        <div className="grid min-h-dvh min-[901px]:grid-cols-[248px_minmax(0,1fr)]" role="status" aria-label="Carregando painel">
            <div className="hidden flex-col gap-3 border-r border-line bg-surface p-5 min-[901px]:flex">
                <Skeleton className="mb-4 h-10 w-36" />
                {Array.from({ length: 6 }, (_, i) => (
                    <Skeleton key={i} className="h-9 w-full rounded-xl" />
                ))}
            </div>
            <div className="flex flex-col gap-5 p-7">
                <Skeleton className="h-10 w-full max-w-md rounded-full" />
                <Skeleton className="h-9 w-64" />
                <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                    {[0, 1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-28 rounded-card" />
                    ))}
                </div>
                <Skeleton className="h-72 rounded-card" />
            </div>
        </div>
    );
}
