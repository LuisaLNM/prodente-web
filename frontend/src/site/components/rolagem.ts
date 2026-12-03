import { useEffect } from 'react';
import Lenis from 'lenis';

/*
 * Rolagem suave com Lenis (só na página inicial).
 * O Lenis interpola a rolagem do mouse/trackpad, deixando o movimento contínuo
 * (combina com a paralaxe). Fica desligado para quem pediu menos movimento no sistema.
 * A instância fica numa variável do módulo para os links do menu poderem usá-la.
 */
let lenis: Lenis | null = null;

export function useRolagemSuave(ativo: boolean) {
    useEffect(() => {
        if (!ativo) return;
        lenis = new Lenis({ autoRaf: true, duration: 1.1 });
        return () => {
            lenis?.destroy();
            lenis = null;
        };
    }, [ativo]);
}

/** Rola até uma seção (#id), descontando a altura do cabeçalho fixo. */
export function rolarPara(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: -72 });
    else {
        const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 72, behavior: reduzir ? 'auto' : 'smooth' });
    }
    // Leva o foco do teclado para a seção (acessibilidade: quem navega por Tab continua dali).
    el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
}
