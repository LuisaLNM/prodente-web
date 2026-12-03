import { motion } from 'motion/react';
import clsx from 'clsx';
import { Cascata, Reveal, filhoCascata } from './Movimento';
import { eyebrow, wrap } from './ui';

/*
 * "Como agendar": 3 cartões com mini ilustrações feitas só com HTML/CSS
 * (formulário, chips de horário e mini calendário), como no protótipo.
 * As ilustrações são decorativas (aria-hidden); o texto explica cada passo.
 */

// Mini calendário: a = livre, f = poucos, x = fechado, s = selecionado.
const MINI_CAL = 'x a a f s a x x a f a a a x'.split(' ');

function MiniForm() {
    return (
        <div className="grid gap-1.5" aria-hidden="true">
            {['Maria das Graças Silva', '000.000.000-00', '(38) 9 0000-0000'].map((t) => (
                <i key={t} className="flex h-7 items-center rounded-lg px-2.5 text-xs not-italic text-muted shadow-[inset_0_0_0_1px_var(--c-line)]">{t}</i>
            ))}
        </div>
    );
}

function MiniChips() {
    return (
        <div className="flex flex-wrap gap-1.5" aria-hidden="true">
            {['Avaliação 30′', 'Limpeza 45′', 'Canal 90′', 'Restauração 60′'].map((t, k) => (
                <span
                    key={t}
                    className={clsx(
                        'rounded-lg px-2 py-1 font-mono text-xs',
                        k === 1 ? 'bg-btn text-on-btn' : 'text-ink-2 shadow-[inset_0_0_0_1px_var(--c-line)]',
                    )}
                >
                    {t}
                </span>
            ))}
        </div>
    );
}

function MiniCal() {
    return (
        <div className="grid grid-cols-7 gap-1" aria-hidden="true">
            {MINI_CAL.map((c, k) => (
                <i
                    key={k}
                    className={clsx(
                        'relative aspect-square rounded-md',
                        c === 's' ? 'bg-btn' : 'bg-surface-2',
                        c === 'x' && 'opacity-40',
                    )}
                >
                    {c !== 'x' && (
                        <span
                            className={clsx(
                                'absolute bottom-[18%] left-1/2 size-1 -translate-x-1/2 rounded-full',
                                c === 'f' ? 'bg-warn' : c === 's' ? 'bg-on-btn' : 'bg-brand',
                            )}
                        />
                    )}
                </i>
            ))}
        </div>
    );
}

const PASSOS = [
    { titulo: 'Seus dados', texto: 'Nome, CPF, telefone e endereço. Leva menos de um minuto.', Mini: MiniForm },
    { titulo: 'O atendimento', texto: 'Escolha o tipo de consulta. Cada um tem o seu tempo reservado.', Mini: MiniChips },
    { titulo: 'Dia e horário', texto: 'Dias com ponto verde têm horário livre. Toque no dia e escolha a hora.', Mini: MiniCal },
];

export function ComoAgendar() {
    return (
        <section id="como" aria-labelledby="como-titulo" className="scroll-mt-20 pb-16 pt-6 outline-none md:pb-24">
            <div className={wrap}>
                <Reveal className="mb-9">
                    <p className={eyebrow}>Como agendar</p>
                    <h2 id="como-titulo" className="mt-3 max-w-[16ch] text-[clamp(32px,4.4vw,54px)] font-semibold leading-[1.05] tracking-[-.035em]">
                        Três passos, menos de um minuto.
                    </h2>
                </Reveal>
                <Cascata as="ul" className="grid gap-3.5 md:grid-cols-3">
                    {PASSOS.map(({ titulo, texto, Mini }, k) => (
                        <motion.li
                            key={titulo}
                            variants={filhoCascata}
                            whileHover={{ y: -4, transition: { type: 'spring', stiffness: 300, damping: 20 } }}
                            className="flex flex-col gap-3 rounded-panel bg-surface p-7 shadow-[inset_0_0_0_1px_var(--c-line)]"
                        >
                            <span className="font-mono text-[13px] text-brand-ink">PASSO {k + 1}</span>
                            <h3 className="text-[22px] font-semibold tracking-[-.02em]">{titulo}</h3>
                            <p className="text-[14.5px] text-ink-2">{texto}</p>
                            <div className="mt-auto pt-3.5"><Mini /></div>
                        </motion.li>
                    ))}
                </Cascata>
            </div>
        </section>
    );
}
