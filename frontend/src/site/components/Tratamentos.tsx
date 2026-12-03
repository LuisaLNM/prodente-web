import { Link } from 'react-router';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import clsx from 'clsx';
import { IconeTipo } from './Icones';
import { Cascata, Contador, Reveal, filhoCascata } from './Movimento';
import { useTipos } from './dados';
import { eyebrow, wrap } from './ui';

/*
 * Grade de tratamentos, vinda da API (GET /publico/tipos): se a clínica cadastrar
 * um tipo novo no painel, ele aparece aqui sozinho.
 * Cards entram em cascata e "saltam" com mola ao passar o mouse (whileHover).
 */
export function Tratamentos() {
    const { data: tipos, isLoading, isError, refetch } = useTipos();

    return (
        <section id="tratamentos" aria-labelledby="trat-titulo" className="scroll-mt-20 py-16 outline-none md:py-24">
            <div className={wrap}>
                <Reveal className="mb-9 flex flex-wrap items-end justify-between gap-6">
                    <div>
                        <p className={eyebrow}>Tratamentos</p>
                        <h2 id="trat-titulo" className="mt-3 max-w-[16ch] text-[clamp(32px,4.4vw,54px)] font-semibold leading-[1.05] tracking-[-.035em]">
                            Do check-up ao sorriso novo.
                        </h2>
                    </div>
                    <div className="max-w-[34em]">
                        <p className="text-[16.5px] text-ink-2">
                            A duração ao lado de cada tratamento é o tempo reservado na agenda. O calendário só mostra horários em
                            que o atendimento inteiro cabe.
                        </p>
                        {tipos && (
                            <p className="mt-3 text-sm text-muted">
                                <b className="text-2xl font-semibold text-ink"><Contador valor={tipos.length} /></b> tipos de atendimento ·{' '}
                                <b className="text-2xl font-semibold text-ink"><Contador valor={60} /></b> dias de agenda aberta
                            </p>
                        )}
                    </div>
                </Reveal>

                {isError ? (
                    <div className="rounded-card bg-warn-soft p-5 text-sm">
                        Não foi possível carregar os tratamentos agora.{' '}
                        <button type="button" className="font-semibold text-brand-ink underline underline-offset-4" onClick={() => refetch()}>
                            Tentar de novo
                        </button>
                    </div>
                ) : isLoading || !tipos ? (
                    <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true" aria-label="Carregando tratamentos">
                        {Array.from({ length: 8 }, (_, k) => <div key={k} className="h-[210px] animate-pulse rounded-card bg-surface-2" />)}
                    </div>
                ) : (
                    <Cascata as="ul" className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                        {tipos.map((t) => (
                            <motion.li
                                key={t.codigo}
                                variants={filhoCascata}
                                whileHover={{ y: -6, transition: { type: 'spring', stiffness: 300, damping: 18 } }}
                                className={clsx(
                                    'group flex min-h-[210px] flex-col gap-2.5 rounded-card bg-surface p-[22px]',
                                    'shadow-[inset_0_0_0_1px_var(--c-line)] transition-shadow duration-300 hover:shadow-[inset_0_0_0_1px_var(--c-line),var(--shadow-soft)]',
                                )}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-ink transition-transform duration-500 ease-out-soft group-hover:rotate-[-8deg] group-hover:scale-110">
                                        <IconeTipo codigo={t.codigo} />
                                    </span>
                                    <span className="rounded-full bg-surface-2 px-2.5 py-0.5 font-mono text-xs text-ink-2">{t.duracao} min</span>
                                </div>
                                <h3 className="mt-1.5 text-lg font-semibold tracking-[-.015em]">{t.nome}</h3>
                                <p className="flex-1 text-sm text-ink-2">{t.descricao}</p>
                                <Link
                                    to={`/agendar?tipo=${t.codigo}`}
                                    className="inline-flex items-center gap-1.5 self-start text-sm font-[550] text-brand-ink transition-[gap] duration-300 ease-out-soft hover:gap-2.5"
                                    aria-label={`Agendar ${t.nome}`}
                                >
                                    Agendar <ArrowRight className="size-4" aria-hidden="true" />
                                </Link>
                            </motion.li>
                        ))}
                    </Cascata>
                )}
            </div>
        </section>
    );
}
