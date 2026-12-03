import { motion } from 'motion/react';
import { History, ShieldCheck, Clock, Wallet } from 'lucide-react';
import clsx from 'clsx';
import { Simbolo } from '../../lib/Logo';
import { Cascata, Paralaxe, Reveal, filhoCascata } from './Movimento';
import { DENTISTA } from './constantes';
import { eyebrow, wrap } from './ui';

/*
 * "Quem atende você": foto com paralaxe (a imagem anda mais devagar que a moldura,
 * que tem overflow escondido) e lista de diferenciais em cascata.
 */
const ITENS = [
    { Icone: ShieldCheck, texto: 'Biossegurança e material esterilizado a cada atendimento' },
    { Icone: History, texto: 'Histórico clínico guardado por paciente' },
    { Icone: Clock, texto: 'Horário reservado com a duração real do procedimento' },
    { Icone: Wallet, texto: 'Pix, cartão de débito, crédito ou dinheiro' },
];

export function Sobre() {
    return (
        <section id="sobre" aria-labelledby="sobre-titulo" className="scroll-mt-20 pb-16 pt-6 outline-none md:pb-24">
            <div className={clsx(wrap, 'grid items-center gap-8 md:grid-cols-[.9fr_1.1fr] md:gap-14')}>
                <Reveal>
                    <div className="relative aspect-[4/3] overflow-hidden rounded-panel md:aspect-[9/11]">
                        {/* A imagem é 16% mais alta que a moldura para sobrar espaço para a paralaxe. */}
                        <Paralaxe distancia={80} className="absolute inset-x-0 -top-[8%] h-[116%]">
                            <img
                                src="/img/procedimento.jpg"
                                alt="Dentista realizando procedimento em paciente"
                                loading="lazy"
                                width={900}
                                height={1100}
                                className="size-full object-cover"
                            />
                        </Paralaxe>
                        <div className="absolute inset-x-4 bottom-4 flex items-center gap-3 rounded-card bg-glass px-4 py-3.5 backdrop-blur-lg">
                            <span className="grid size-10 shrink-0 place-items-center rounded-[11px] bg-brand text-white" aria-hidden="true">
                                <Simbolo className="size-8" />
                            </span>
                            <div>
                                <b className="font-semibold">{DENTISTA}</b>
                                <div className="text-[13px] text-muted">Cirurgião-dentista · Prodente</div>
                            </div>
                        </div>
                    </div>
                </Reveal>
                <div>
                    <Reveal>
                        <p className={eyebrow}>Quem atende você</p>
                        <h2 id="sobre-titulo" className="mb-[18px] mt-3.5 text-[clamp(30px,3.8vw,48px)] font-semibold leading-[1.05] tracking-[-.035em]">
                            {DENTISTA}
                        </h2>
                        <p className="max-w-[36em] text-[16.5px] text-ink-2">
                            À frente da Prodente em Januária, o Dr. Richard acompanha cada paciente do diagnóstico ao fim do
                            tratamento. O histórico de consultas fica registrado, então cada retorno começa de onde o anterior parou.
                        </p>
                    </Reveal>
                    <Cascata as="ul" className="mt-7 grid gap-3.5 sm:grid-cols-2">
                        {ITENS.map(({ Icone, texto }) => (
                            <motion.li key={texto} variants={filhoCascata} className="flex items-start gap-2.5 text-[14.5px] text-ink-2">
                                <Icone className="mt-0.5 size-[18px] shrink-0 text-brand-ink" aria-hidden="true" />
                                {texto}
                            </motion.li>
                        ))}
                    </Cascata>
                </div>
            </div>
        </section>
    );
}
