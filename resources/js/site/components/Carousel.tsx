import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { Link } from 'react-router';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import clsx from 'clsx';
import { SLIDES } from './constantes';
import { nomeCurto, useTipos } from './dados';
import { btn } from './ui';

/*
 * Carrossel de imagens com "peek" (os vizinhos aparecem nas laterais).
 * - Avança sozinho a cada 6 s; o ponto ativo vira uma barra que enche (animação CSS).
 *   Quando a barra termina (evento animationend), passa para o próximo slide.
 * - Pausa: botão pausar/reproduzir, mouse em cima, foco do teclado dentro, fora da tela.
 *   Com "reduzir movimento" começa pausado (regra WCAG 2.2.2: nada se move sozinho sem controle).
 * - Teclado: setas ← → quando o foco está no carrossel; slides escondidos ficam "inert"
 *   (o Tab não entra em botões que não estão visíveis).
 * - Toque: arrastar para o lado troca o slide.
 */
const DURACAO = 6; // segundos por slide
const GAP = 20;

export function Carousel() {
    const reduzir = useReducedMotion();
    const tipos = useTipos();
    const secao = useRef<HTMLElement>(null);
    const vp = useRef<HTMLDivElement>(null);
    const [i, setI] = useState(0);
    const [tocando, setTocando] = useState(!reduzir);
    const [hover, setHover] = useState(false);
    const [focoDentro, setFocoDentro] = useState(false);
    const [larg, setLarg] = useState(0);
    const visivel = useInView(secao, { amount: 0.3 });
    const x0 = useRef<number | null>(null);
    const n = SLIDES.length;

    // Mede a largura disponível para calcular o tamanho de cada slide (mesma conta do protótipo).
    useLayoutEffect(() => {
        const el = vp.current;
        if (!el) return;
        const ro = new ResizeObserver(() => setLarg(el.offsetWidth));
        ro.observe(el);
        setLarg(el.offsetWidth);
        return () => ro.disconnect();
    }, []);
    useEffect(() => { if (reduzir) setTocando(false); }, [reduzir]);

    const ir = (k: number) => setI(((k % n) + n) % n);
    const sw = Math.min(1120, larg - (larg < 700 ? 40 : 160));
    const deslocamento = (larg - sw) / 2 - i * (sw + GAP);
    const pausado = !tocando || hover || focoDentro || !visivel;

    const nomeTipo = (cod: number) => {
        const t = tipos.data?.find((x) => x.codigo === cod);
        return t ? `Agendar ${nomeCurto(t.nome)}` : 'Agendar';
    };

    const teclado = (e: KeyboardEvent) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); ir(i + 1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); ir(i - 1); }
    };
    const soltar = (e: PointerEvent) => {
        if (x0.current == null) return;
        const dx = e.clientX - x0.current;
        x0.current = null;
        if (Math.abs(dx) > 50) ir(i + (dx < 0 ? 1 : -1));
    };

    return (
        <section
            ref={secao}
            className={clsx('relative pb-6 pt-14', pausado && 'pd-paused')}
            aria-roledescription="carrossel"
            aria-label="Destaques da clínica"
            onKeyDown={teclado}
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
            onFocus={() => setFocoDentro(true)}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocoDentro(false); }}
        >
            <div
                ref={vp}
                className="overflow-hidden [touch-action:pan-y]"
                onPointerDown={(e) => { x0.current = e.clientX; }}
                onPointerUp={soltar}
                onPointerCancel={() => { x0.current = null; }}
            >
                <motion.div
                    className="flex"
                    style={{ gap: GAP }}
                    animate={{ x: larg ? deslocamento : 0 }}
                    transition={reduzir ? { duration: 0 } : { duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
                    aria-live={tocando ? 'off' : 'polite'}
                >
                    {SLIDES.map((s, k) => {
                        const on = k === i;
                        return (
                            <div
                                key={s.img}
                                role="group"
                                aria-roledescription="slide"
                                aria-label={`${k + 1} de ${n}: ${s.titulo}`}
                                inert={!on}
                                onClick={() => { if (!on) ir(k); }}
                                className={clsx(
                                    'relative aspect-[4/5] shrink-0 select-none overflow-hidden rounded-panel bg-surface-2 transition-[opacity,transform] duration-[900ms] ease-out-soft sm:aspect-[16/8]',
                                    on ? 'opacity-100' : 'scale-[.94] cursor-pointer opacity-45',
                                )}
                                style={{ width: sw > 0 ? sw : '86vw' }}
                            >
                                <img
                                    src={`/img/${s.img}`}
                                    alt={s.alt}
                                    width={1600}
                                    height={900}
                                    draggable={false}
                                    loading={k ? 'lazy' : 'eager'}
                                    className={clsx(
                                        'pointer-events-none size-full object-cover transition-transform ease-linear',
                                        on && !reduzir ? 'scale-[1.12] duration-[7000ms]' : 'scale-[1.04] duration-700',
                                    )}
                                />
                                <div className="absolute inset-x-0 bottom-0 flex flex-col items-start justify-between gap-4 bg-gradient-to-b from-transparent to-black/65 p-5 text-white sm:flex-row sm:items-end sm:gap-5 sm:px-8 sm:py-7">
                                    <div>
                                        <h3 className="text-[clamp(22px,2.8vw,36px)] font-semibold leading-tight tracking-[-.03em]">{s.titulo}</h3>
                                        <p className="mt-1.5 max-w-[36em] text-[15px] opacity-90">{s.texto}</p>
                                    </div>
                                    <Link
                                        to={`/agendar?tipo=${s.tipo}`}
                                        className={clsx(btn.fantasma('sm'), '!bg-white/20 !text-white !shadow-none backdrop-blur-md hover:!bg-white/30')}
                                    >
                                        {nomeTipo(s.tipo)}
                                    </Link>
                                </div>
                            </div>
                        );
                    })}
                </motion.div>
            </div>

            <div className="mt-[22px] flex items-center justify-center gap-3.5">
                <button type="button" className={clsx(btn.icone, 'bg-surface-2')} onClick={() => ir(i - 1)} aria-label="Imagem anterior">
                    <ChevronLeft className="size-[18px]" aria-hidden="true" />
                </button>
                <div className="flex gap-2 rounded-full bg-surface-2 px-3.5 py-2.5">
                    {SLIDES.map((s, k) => (
                        <button
                            key={s.img}
                            type="button"
                            onClick={() => ir(k)}
                            aria-label={`Ir para imagem ${k + 1}: ${s.titulo}`}
                            aria-current={k === i ? 'true' : undefined}
                            className={clsx(
                                'relative h-2 overflow-hidden rounded-full bg-ink/20 transition-[width] duration-500 ease-out-soft',
                                k === i ? 'w-11' : 'w-2 hover:bg-ink/40',
                            )}
                        >
                            {k === i && (
                                <i
                                    key={`${i}-${tocando}`}
                                    className={clsx('absolute inset-0 bg-ink', tocando ? 'pd-fill' : 'scale-x-100')}
                                    style={{ '--pd-dur': `${DURACAO}s` } as CSSProperties}
                                    onAnimationEnd={() => ir(i + 1)}
                                />
                            )}
                        </button>
                    ))}
                </div>
                {/* Com "reduzir movimento" não há reprodução automática, então o botão nem aparece. */}
                {!reduzir && <button
                    type="button"
                    className={clsx(btn.icone, 'bg-surface-2')}
                    onClick={() => setTocando((t) => !t)}
                    aria-label={tocando ? 'Pausar carrossel' : 'Reproduzir carrossel'}
                >
                    {tocando ? <Pause className="size-[18px]" aria-hidden="true" /> : <Play className="size-[18px]" aria-hidden="true" />}
                </button>}
                <button type="button" className={clsx(btn.icone, 'bg-surface-2')} onClick={() => ir(i + 1)} aria-label="Próxima imagem">
                    <ChevronRight className="size-[18px]" aria-hidden="true" />
                </button>
            </div>
            <p className="mt-3 text-center text-[11.5px] text-muted">Imagens ilustrativas · Unsplash</p>
        </section>
    );
}
