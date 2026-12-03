import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './lib/auth';
import { ErroInesperado } from './lib/ErroInesperado';

/*
 * Componente raiz do React.
 * - QueryClientProvider: TanStack Query guarda em cache as respostas da API (AJAX).
 * - AuthProvider: sabe quem está logado (consultando /api/me, só dentro do /painel).
 * - BrowserRouter + Routes: cada URL mostra uma tela, sem recarregar a página.
 * - lazy(): cada área é baixada só quando o usuário entra nela (site mais leve).
 * - ErroInesperado: se uma tela quebrar, mostra "Algo deu errado" em vez de tela branca.
 * - path="*": endereço que não existe mostra a página "não encontrada" (404).
 */

const SitePage = lazy(() => import('./site/SitePage'));
const AgendarPage = lazy(() => import('./site/AgendarPage'));
const LegalPage = lazy(() => import('./site/LegalPage'));
const LoginPage = lazy(() => import('./painel/LoginPage'));
const PainelLayout = lazy(() => import('./painel/PainelLayout'));
const InicioPage = lazy(() => import('./painel/InicioPage'));
const AgendaPage = lazy(() => import('./painel/AgendaPage'));
const AtendimentosPage = lazy(() => import('./painel/AtendimentosPage'));
const PacientesPage = lazy(() => import('./painel/PacientesPage'));
const PacientePage = lazy(() => import('./painel/PacientePage'));
const TiposPage = lazy(() => import('./painel/TiposPage'));
const UsuariosPage = lazy(() => import('./painel/UsuariosPage'));
const IntegracoesPage = lazy(() => import('./painel/IntegracoesPage'));
const AuditoriaPage = lazy(() => import('./painel/AuditoriaPage'));
const NaoEncontradoPage = lazy(() => import('./painel/NaoEncontradoPage'));
const ErroPage = lazy(() => import('./site/ErroPage'));
const CookieBanner = lazy(() => import('./site/CookieBanner'));

const queryClient = new QueryClient({
    defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } },
});

function Carregando() {
    return (
        <div className="grid min-h-dvh place-items-center text-muted" role="status">
            Carregando…
        </div>
    );
}

export default function Rotas() {
    return (
        <QueryClientProvider client={queryClient}>
            <BrowserRouter>
                <AuthProvider>
                    <ErroInesperado>
                        <Suspense fallback={<Carregando />}>
                            <Routes>
                                <Route path="/" element={<SitePage />} />
                                <Route path="/agendar" element={<AgendarPage />} />
                                <Route path="/privacidade" element={<LegalPage doc="privacidade" />} />
                                <Route path="/termos" element={<LegalPage doc="termos" />} />
                                <Route path="/cancelamento" element={<LegalPage doc="cancelamento" />} />
                                <Route path="/cookies" element={<LegalPage doc="cookies" />} />

                                <Route path="/painel/login" element={<LoginPage />} />
                                <Route path="/painel" element={<PainelLayout />}>
                                    <Route index element={<InicioPage />} />
                                    <Route path="agenda" element={<AgendaPage />} />
                                    <Route path="atendimentos" element={<AtendimentosPage />} />
                                    <Route path="pacientes" element={<PacientesPage />} />
                                    <Route path="pacientes/:id" element={<PacientePage />} />
                                    <Route path="tipos" element={<TiposPage />} />
                                    <Route path="usuarios" element={<UsuariosPage />} />
                                    <Route path="integracoes" element={<IntegracoesPage />} />
                                    <Route path="auditoria" element={<AuditoriaPage />} />
                                    <Route path="*" element={<NaoEncontradoPage />} />
                                </Route>
                                <Route path="*" element={<ErroPage />} />
                            </Routes>
                            <CookieBanner />
                        </Suspense>
                    </ErroInesperado>
                </AuthProvider>
            </BrowserRouter>
        </QueryClientProvider>
    );
}
