import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import {
    animate, motion, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform,
    type Variants,
} from 'motion/react';

/*
 * Peças de animação reutilizáveis do site (biblioteca Motion).
 * Regra geral: só animamos transform (posição/escala) e opacity, que a placa de vídeo
 * processa sem recalcular o layout — por isso fica fluido até em celular simples.
 * Toda peça respeita "reduzir movimento" do sistema (useReducedMotion).
 */

const EASE = [0.2, 0.8, 0.2, 1] as const;

/** Aparece subindo quando entra na tela (uma vez só: viewport once). */
export function Reveal({ children, className, delay = 0, y = 28 }: { children: ReactNode; className?: string; delay?: number; y?: number }) {
    const reduzir = useReducedMotion();
    return (
        <motion.div
            className={className}
            initial={reduzir ? false : { opacity: 0, y }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '0px 0px -10% 0px' }}
            transition={{ duration: 0.8, ease: EASE, delay }}
        >
            {children}
        </motion.div>
    );
}

/** Variantes para listas em "cascata": o pai dispara e cada filho entra um pouco depois do outro. */
export const paiCascata: Variants = { oculto: {}, visivel: { transition: { staggerChildren: 0.08 } } };
export const filhoCascata: Variants = {
    oculto: { opacity: 0, y: 24 },
    visivel: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } },
};

/** Container de cascata pronto (grid de cards, por exemplo). */
export function Cascata({ children, className, as = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'ul' }) {
    const reduzir = useReducedMotion();
    const C = as === 'ul' ? motion.ul : motion.div;
    return (
        <C className={className} variants={paiCascata} initial={reduzir ? false : 'oculto'} whileInView="visivel" viewport={{ once: true, margin: '0px 0px -10% 0px' }}>
            {children}
        </C>
    );
}

/**
 * Título com revelação palavra por palavra ("split text").
 * Cada palavra fica dentro de uma "janela" com overflow escondido e sobe de baixo.
 * O leitor de tela lê o texto normalmente (as palavras continuam separadas por espaço).
 */
export function PalavrasReveladas({ partes, atraso = 0.1 }: { partes: { texto: string; destaque?: boolean }[]; atraso?: number }) {
    const reduzir = useReducedMotion();
    let i = 0;
    return (
        <>
            {partes.map((p, k) => (
                <span key={k} className={p.destaque ? 'text-brand-ink' : undefined}>
                    {p.texto.split(' ').filter(Boolean).map((palavra, j) => {
                        const n = i++;
                        // O espaço fica FORA da "janela" (inline-block engole espaços no fim).
                        return (
                            <Fragment key={j}>
                                <span className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                                    <motion.span
                                        className="inline-block"
                                        initial={reduzir ? false : { y: '105%', opacity: 0 }}
                                        animate={{ y: 0, opacity: 1 }}
                                        transition={{ duration: 0.9, ease: EASE, delay: atraso + n * 0.07 }}
                                    >
                                        {palavra}
                                    </motion.span>
                                </span>{' '}
                            </Fragment>
                        );
                    })}
                </span>
            ))}
        </>
    );
}

/**
 * Botão "magnético": segue levemente o ponteiro quando o mouse passa por cima.
 * Usa molas (useSpring) para o movimento parecer físico. Desligado com menos movimento
 * e em telas de toque (lá não existe "passar o mouse").
 */
export function Magnetico({ children, forca = 0.3, className }: { children: ReactNode; forca?: number; className?: string }) {
    const reduzir = useReducedMotion();
    const x = useSpring(0, { stiffness: 220, damping: 15, mass: 0.4 });
    const y = useSpring(0, { stiffness: 220, damping: 15, mass: 0.4 });
    return (
        <motion.div
            className={className ?? 'inline-block'}
            style={{ x, y }}
            onPointerMove={(e) => {
                if (reduzir || e.pointerType !== 'mouse') return;
                const r = e.currentTarget.getBoundingClientRect();
                x.set((e.clientX - r.left - r.width / 2) * forca);
                y.set((e.clientY - r.top - r.height / 2) * forca);
            }}
            onPointerLeave={() => { x.set(0); y.set(0); }}
        >
            {children}
        </motion.div>
    );
}

/** Número que conta de 0 até o valor quando aparece na tela. */
export function Contador({ valor, sufixo = '' }: { valor: number; sufixo?: string }) {
    const ref = useRef<HTMLSpanElement>(null);
    const visto = useInView(ref, { once: true });
    const reduzir = useReducedMotion();
    const mv = useMotionValue(reduzir ? valor : 0);
    const texto = useTransform(mv, (v) => `${Math.round(v)}${sufixo}`);
    useEffect(() => {
        if (!visto) return;
        if (reduzir) { mv.set(valor); return; }
        const a = animate(mv, valor, { duration: 1.4, ease: EASE });
        return () => a.stop();
    }, [visto, valor, reduzir, mv]);
    return <motion.span ref={ref} className="tabular">{texto}</motion.span>;
}

/**
 * Paralaxe: o conteúdo anda um pouco mais devagar que a rolagem, dando profundidade.
 * `distancia` = quantos px ele desloca do início ao fim da passagem pela tela.
 */
export function Paralaxe({ children, distancia = 60, className }: { children: ReactNode; distancia?: number; className?: string }) {
    const ref = useRef<HTMLDivElement>(null);
    const reduzir = useReducedMotion();
    const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
    const y = useTransform(scrollYProgress, [0, 1], reduzir ? [0, 0] : [distancia / 2, -distancia / 2]);
    return (
        <motion.div ref={ref} style={{ y }} className={className}>
            {children}
        </motion.div>
    );
}
