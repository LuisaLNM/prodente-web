import { useRef } from 'react';
import { Link } from 'react-router';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowRight, CalendarDays, Clock } from 'lucide-react';
import clsx from 'clsx';
import { Simbolo } from '../../lib/Logo';
import { dataCurta, ymd } from '../../lib/format';
import { HeroShader } from './HeroShader';
import { Magnetico, PalavrasReveladas } from './Movimento';
import { useCalendario, useTipos } from './dados';
import { rolarPara } from './rolagem';
import { TELEFONE } from './constantes';
import { btn, eyebrow, wrap } from './ui';

/*
 * Herói (primeira dobra) da página inicial.
 * - Fundo: shader WebGL animado (ou vídeo, se HERO_VIDEO for definido).
 * - Título com revelação palavra por palavra.
 * - Arte à direita: ladrilho com o símbolo que inclina seguindo o mouse (efeito 3D)
 *   e "chips" flutuantes; o chip "Próximo horário" vem da API de verdade.
 * - Paralaxe: a arte sobe mais devagar que o texto ao rolar.
 */

/**
 * Vídeo opcional do herói. Para usar, coloque o arquivo em public/media/hero.mp4
 * e troque null por '/media/hero.mp4' (e um pôster em /media/hero.jpg, se quiser).
 * Não testamos a existência do arquivo via rede para não gerar um pedido 404 a cada visita.
 */
const HERO_VIDEO: { src: string; poster?: string } | null = null;

export function Hero() {
    const reduzir = useReducedMotion();
    const secao = useRef<HTMLElement>(null);

    // Paralaxe da arte e leve "afastamento" do texto quando o herói sai da tela.
    const { scrollYProgress } = useScroll({ target: secao, offset: ['start start', 'end start'] });
    const yArte = useTransform(scrollYProgress, [0, 1], reduzir ? [0, 0] : [0, 120]);
    const opTexto = useTransform(scrollYProgress, [0, 0.8], reduzir ? [1, 1] : [1, 0.2]);

    // Inclinação 3D do ladrilho: posição do mouse -> ângulo, suavizado por mola.
    const rx = useSpring(0, { stiffness: 120, damping: 14 });
    const ry = useSpring(0, { stiffness: 120, damping: 14 });

    // "Próximo horário" para uma avaliação (tipo 1, 30 min), como no protótipo.
    const hoje = new Date();
    const cal = useCalendario(1, ymd(hoje).slice(0, 7));
    const proximo = cal.data?.proximo;
    const tipos = useTipos();
    const limpeza = tipos.data?.find((t) => t.codigo === 2);

    return (
        <section
            ref={secao}
            aria-labelledby="hero-titulo"
            className="relative isolate overflow-hidden bg-[radial-gradient(80%_90%_at_80%_20%,var(--c-hero-b),transparent_60%),var(--c-hero-a)]"
            onPointerMove={(e) => {
                if (reduzir || e.pointerType !== 'mouse') return;
                const r = e.currentTarget.getBoundingClientRect();
                ry.set(((e.clientX - r.left) / r.width - 0.7) * 22);
                rx.set(-((e.clientY - r.top) / r.height - 0.5) * 22);
            }}
            onPointerLeave={() => { rx.set(0); ry.set(0); }}
        >
            {HERO_VIDEO ? (
                <video
                    className="absolute inset-0 -z-10 size-full object-cover opacity-60"
                    src={HERO_VIDEO.src}
                    poster={HERO_VIDEO.poster}
                    autoPlay={!reduzir}
                    muted
                    loop
                    playsInline
                    aria-hidden="true"
                />
            ) : (
                <HeroShader className="absolute inset-0 -z-10 block size-full" />
            )}

            <div className={clsx(wrap, 'grid items-center gap-10 pb-[72px] pt-14 md:pt-[88px] lg:grid-cols-[1.25fr_.75fr]')}>
                <motion.div style={{ opacity: opTexto }}>
                    <motion.p
                        className={eyebrow}
                        initial={reduzir ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6 }}
                    >
                        Cirurgião-dentista · Januária – MG
                    </motion.p>
                    <h1 id="hero-titulo" className="mb-[22px] mt-[18px] text-[clamp(42px,6.6vw,86px)] font-[620] leading-[.98] tracking-[-.045em]">
                        <PalavrasReveladas partes={[{ texto: 'Seu sorriso, cuidado' }, { texto: 'no tempo certo.', destaque: true }]} />
                    </h1>
                    <motion.p
                        className="max-w-[34em] text-[clamp(17px,1.6vw,20px)] text-ink-2"
                        initial={reduzir ? false : { opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, delay: 0.55 }}
                    >
                        Clínica odontológica do Dr. Richard Normanha Medina. Cada consulta é marcada com a duração que o seu
                        tratamento pede, para você ser atendido sem pressa e sem espera.
                    </motion.p>
                    <motion.div
                        className="mt-8 flex flex-wrap gap-3"
                        initial={reduzir ? false : { opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, delay: 0.7 }}
                    >
                        <Magnetico>
                            <Link to="/agendar" className={clsx(btn.primario('lg'), 'group')}>
                                Agendar consulta
                                <ArrowRight className="size-[18px] transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                            </Link>
                        </Magnetico>
                        <a href="#tratamentos" className={btn.fantasma('lg')} onClick={(e) => { e.preventDefault(); rolarPara('tratamentos'); }}>
                            Ver tratamentos
                        </a>
                    </motion.div>
                    <motion.ul
                        className="mt-10 flex flex-wrap gap-x-7 gap-y-2.5 text-[13.5px] text-ink-2"
                        initial={reduzir ? false : { opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.8, delay: 0.9 }}
                    >
                        {['Agendamento online a qualquer hora', 'Seg a sex 08h–18h · sáb 08h–12h', TELEFONE].map((f) => (
                            <li key={f} className="inline-flex items-center gap-2">
                                <i className="size-[7px] rounded-full bg-brand" aria-hidden="true" />
                                <span className={f === TELEFONE ? 'font-mono' : undefined}>{f}</span>
                            </li>
                        ))}
                    </motion.ul>
                </motion.div>

                {/* Arte decorativa (aria-hidden), exceto o chip do próximo horário que é informação útil. */}
                <motion.div style={{ y: yArte }} className="relative hidden aspect-square w-full max-w-[420px] justify-self-center [perspective:900px] lg:block">
                    <motion.div
                        initial={reduzir ? false : { opacity: 0, scale: 0.85, rotate: -8 }}
                        animate={{ opacity: 1, scale: 1, rotate: 0 }}
                        transition={{ type: 'spring', stiffness: 70, damping: 14, delay: 0.3 }}
                        className="absolute inset-[10%]"
                        aria-hidden="true"
                    >
                        <motion.div
                            style={{ rotateX: rx, rotateY: ry }}
                            className="pd-float grid size-full place-items-center rounded-[34%] bg-[linear-gradient(145deg,color-mix(in_srgb,var(--c-brand)_92%,#fff),color-mix(in_srgb,var(--c-brand)_70%,#000))] text-white shadow-float [box-shadow:var(--shadow-float),inset_0_1px_0_rgb(255_255_255/.4)]"
                        >
                            <Simbolo className="size-[74%] drop-shadow-[0_8px_18px_rgb(0_0_0/.22)]" />
                        </motion.div>
                    </motion.div>

                    <motion.div
                        initial={reduzir ? false : { opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.8, delay: 0.9 }}
                        className="absolute bottom-[14%] left-[-6%]"
                    >
                        <div className="pd-float-slow flex items-center gap-2.5 rounded-card bg-surface px-3.5 py-3 text-[13px] text-ink shadow-soft" role="status" aria-live="polite">
                            <span className="grid size-[34px] place-items-center rounded-[10px] bg-brand-soft text-brand-ink" aria-hidden="true">
                                <CalendarDays className="size-[18px]" />
                            </span>
                            <span>
                                <b className="block font-semibold">Próximo horário</b>
                                <span className="text-muted">
                                    {cal.isLoading ? 'calculando…' : proximo ? `${dataCurta(proximo.data)} · ${proximo.hora}` : 'agenda cheia'}
                                </span>
                            </span>
                        </div>
                    </motion.div>

                    <motion.div
                        initial={reduzir ? false : { opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.8, delay: 1.05 }}
                        className="absolute right-[-4%] top-[8%]"
                        aria-hidden="true"
                    >
                        <div className="pd-float-slow flex items-center gap-2.5 rounded-card bg-surface px-3.5 py-3 text-[13px] text-ink shadow-soft [animation-duration:13s]">
                            <span className="grid size-[34px] place-items-center rounded-[10px] bg-brand-soft text-brand-ink">
                                <Clock className="size-[18px]" />
                            </span>
                            <span>
                                <b className="block font-semibold">Limpeza</b>
                                <span className="font-mono text-muted">{limpeza?.duracao ?? 45} min</span>
                            </span>
                        </div>
                    </motion.div>
                </motion.div>
            </div>
        </section>
    );
}
