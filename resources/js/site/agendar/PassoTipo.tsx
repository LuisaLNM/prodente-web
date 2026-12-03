import { motion } from 'motion/react';
import clsx from 'clsx';
import type { Tipo } from '../../lib/types';
import { IconeTipo } from '../components/Icones';

/*
 * Passo 2: escolha do tipo de atendimento.
 * São botões de rádio de verdade (input type="radio", escondido visualmente) dentro de
 * cartões: assim o teclado (setas) e o leitor de tela funcionam sem código extra.
 */
export function PassoTipo({ tipos, valor, onChange }: { tipos: Tipo[]; valor: number | null; onChange: (c: number) => void }) {
    return (
        <fieldset>
            <legend className="sr-only">Tipo de atendimento</legend>
            <div className="grid gap-3 sm:grid-cols-2">
                {tipos.map((t) => {
                    const on = valor === t.codigo;
                    return (
                        <motion.label
                            key={t.codigo}
                            whileHover={{ y: -2 }}
                            whileTap={{ scale: 0.98 }}
                            className={clsx(
                                'flex cursor-pointer items-start gap-3.5 rounded-card bg-surface p-[18px] transition-shadow has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand',
                                on ? 'shadow-[inset_0_0_0_2px_var(--c-brand)]' : 'shadow-[inset_0_0_0_1px_var(--c-line)]',
                            )}
                        >
                            <input type="radio" name="tipo" value={t.codigo} checked={on} onChange={() => onChange(t.codigo)} className="sr-only" />
                            <span className={clsx('grid size-[42px] shrink-0 place-items-center rounded-xl transition-colors', on ? 'bg-btn text-on-btn' : 'bg-surface-2 text-ink-2')}>
                                <IconeTipo codigo={t.codigo} />
                            </span>
                            <span className="min-w-0 flex-1">
                                <b className="flex justify-between gap-2 text-[15.5px] font-semibold">
                                    {t.nome}
                                    <span className="h-fit shrink-0 rounded-full bg-surface-2 px-2.5 py-0.5 font-mono text-xs font-normal text-ink-2">{t.duracao} min</span>
                                </b>
                                <span className="mt-1 block text-[13.5px] text-ink-2">{t.descricao}</span>
                            </span>
                        </motion.label>
                    );
                })}
            </div>
        </fieldset>
    );
}
