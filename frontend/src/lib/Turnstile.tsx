import { useEffect, useRef } from 'react';

/**
 * Widget do Cloudflare Turnstile (proteção contra robôs).
 * Gera um token que o formulário envia; o SERVIDOR confere o token com a Cloudflare.
 * A "site key" é pública por natureza e vem do <meta> gerado pelo Laravel.
 */
declare global {
    interface Window {
        turnstile?: {
            render: (el: HTMLElement, opts: Record<string, unknown>) => string;
            reset: (id?: string) => void;
            remove: (id: string) => void;
        };
    }
}

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let carregando: Promise<void> | null = null;

function carregarScript() {
    if (window.turnstile) return Promise.resolve();
    carregando ??= new Promise<void>((ok, erro) => {
        const s = document.createElement('script');
        s.src = SRC;
        s.async = true;
        s.onload = () => ok();
        s.onerror = () => erro(new Error('Turnstile indisponível'));
        document.head.appendChild(s);
    });
    return carregando;
}

export function siteKeyTurnstile() {
    // Chave PÚBLICA (a secreta fica só no backend). Vem de frontend/.env → VITE_TURNSTILE_SITE_KEY.
    return import.meta.env.VITE_TURNSTILE_SITE_KEY ?? '';
}

export function Turnstile({ onToken, resetKey = 0 }: { onToken: (t: string) => void; resetKey?: number }) {
    const ref = useRef<HTMLDivElement>(null);
    const id = useRef<string | null>(null);

    useEffect(() => {
        const chave = siteKeyTurnstile();
        if (!chave || !ref.current) return;
        let vivo = true;
        carregarScript()
            .then(() => {
                if (!vivo || !ref.current || !window.turnstile) return;
                id.current = window.turnstile.render(ref.current, {
                    sitekey: chave,
                    language: 'pt-br',
                    appearance: 'interaction-only', // só aparece se precisar de interação
                    callback: (t: string) => onToken(t),
                    'expired-callback': () => onToken(''),
                });
            })
            .catch(() => onToken(''));
        return () => {
            vivo = false;
            if (id.current && window.turnstile) window.turnstile.remove(id.current);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [resetKey]);

    return <div ref={ref} className="min-h-0" />;
}
