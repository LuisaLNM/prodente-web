import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Cookie } from 'lucide-react';

/*
 * Aviso de cookies (LGPD) mostrado nas páginas públicas até o visitante escolher.
 *
 * O site usa só cookies ESSENCIAIS (sessão, proteção CSRF, anti-robô), que a LGPD permite
 * sem consentimento porque sem eles o site não funciona com segurança. Por isso o aviso
 * é informativo: não há caixinhas para marcar (e nada vem pré-marcado).
 * A escolha fica no localStorage do navegador (não é cookie e não vai para o servidor).
 * Se a versão da política mudar, o aviso volta a aparecer.
 */
const CHAVE_COOKIES = 'prodente-cookies';
const VERSAO_COOKIES = '2026-12';

type Escolha = { versao: string; escolha: 'essenciais'; em: string };

function jaEscolheu(): boolean {
    try {
        const v = JSON.parse(localStorage.getItem(CHAVE_COOKIES) ?? 'null') as Escolha | null;
        return v?.versao === VERSAO_COOKIES;
    } catch {
        return false; // JSON inválido ou localStorage bloqueado: mostra o aviso de novo
    }
}

export default function CookieBanner() {
    const { pathname } = useLocation();
    const [aberto, setAberto] = useState(false);

    // Lê o localStorage só depois de montar (evita diferença entre servidor e navegador).
    useEffect(() => { setAberto(!jaEscolheu()); }, []);

    const entendi = () => {
        const v: Escolha = { versao: VERSAO_COOKIES, escolha: 'essenciais', em: new Date().toISOString() };
        try { localStorage.setItem(CHAVE_COOKIES, JSON.stringify(v)); } catch { /* modo privado: só fecha */ }
        setAberto(false);
    };

    // O painel da equipe é área interna: o aviso não aparece lá.
    if (pathname.startsWith('/painel')) return null;
    const naPaginaCookies = pathname === '/cookies';

    return (
        <AnimatePresence>
            {aberto && (
                <motion.div
                    role="region"
                    aria-label="Aviso de cookies"
                    initial={{ opacity: 0, y: 40 }}
                    animate={{ opacity: 1, y: 0, transition: { type: 'spring', stiffness: 260, damping: 26, delay: 0.6 } }}
                    exit={{ opacity: 0, y: 40, transition: { duration: 0.25 } }}
                    className="fixed inset-x-3 bottom-3 z-[70] mx-auto flex max-w-[560px] flex-col gap-3 rounded-card border border-line/70 bg-glass p-3.5 text-[13.5px] text-ink shadow-float backdrop-blur-xl sm:inset-x-auto sm:left-5 sm:bottom-5 sm:flex-row sm:items-center sm:p-4"
                >
                    <p className="flex flex-1 items-start gap-2.5 leading-snug">
                        <Cookie className="mt-0.5 size-[18px] shrink-0 text-brand-ink" aria-hidden="true" />
                        <span>
                            Usamos apenas cookies essenciais para o site funcionar com segurança. Nada de anúncios ou rastreamento.
                        </span>
                    </p>
                    <div className="flex shrink-0 gap-2">
                        {!naPaginaCookies && (
                            <Link
                                to="/cookies"
                                className="inline-flex h-9 flex-1 items-center justify-center rounded-full bg-surface px-4 text-[13.5px] font-[550] shadow-[inset_0_0_0_1px_var(--c-line)] hover:bg-surface-2 sm:flex-none"
                            >
                                Ver detalhes
                            </Link>
                        )}
                        <button
                            type="button"
                            onClick={entendi}
                            className="inline-flex h-9 flex-1 items-center justify-center rounded-full bg-btn px-4 text-[13.5px] font-[550] text-on-btn hover:brightness-110 sm:flex-none"
                        >
                            Entendi
                        </button>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
