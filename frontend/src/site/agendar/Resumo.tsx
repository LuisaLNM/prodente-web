import { AnimatePresence, motion } from 'motion/react';
import { CalendarDays, Clock, User } from 'lucide-react';
import clsx from 'clsx';
import type { Tipo } from '../../lib/types';
import { dataLonga } from '../../lib/format';
import { IcDente } from '../components/Icones';
import { DENTISTA } from '../components/constantes';
import { paraHm, paraMin } from './schema';

/*
 * Cartão "Resumo" à direita (fixo ao rolar no desktop; compacto no topo no celular).
 * Cada linha "acende" quando a informação é preenchida e o valor troca com animação.
 */
export function Resumo({ nome, tipo, data, hora, compacto }: { nome: string; tipo: Tipo | null; data: string | null; hora: string | null; compacto?: boolean }) {
    const linhas = [
        { Icone: User, rotulo: 'Paciente', valor: nome.trim() || null },
        { Icone: IcDente, rotulo: 'Atendimento', valor: tipo ? `${tipo.nome} · ${tipo.duracao} min` : null },
        { Icone: CalendarDays, rotulo: 'Data', valor: data ? dataLonga(data) : null },
        { Icone: Clock, rotulo: 'Horário', valor: hora && tipo ? `${hora} – ${paraHm(paraMin(hora) + tipo.duracao)}` : null },
    ];
    return (
        <aside
            aria-label="Resumo do agendamento"
            className={clsx(
                'rounded-panel bg-surface shadow-[inset_0_0_0_1px_var(--c-line)]',
                compacto ? 'px-5 py-3.5' : 'p-5 lg:sticky lg:top-24 lg:p-6',
            )}
        >
            <h2 className={clsx('mb-2 text-[13px] font-semibold uppercase tracking-[.08em] text-muted', compacto ? 'hidden' : 'max-lg:hidden')}>Resumo</h2>
            <dl className={clsx('grid grid-cols-2 gap-x-4', !compacto && 'lg:grid-cols-1', compacto && 'md:grid-cols-4')}>
                {linhas.map(({ Icone, rotulo, valor }) => (
                    <div
                        key={rotulo}
                        className={clsx('flex items-start gap-3 py-2', !compacto && 'lg:border-b lg:border-line lg:py-3.5 lg:last:border-b-0')}
                    >
                        <span
                            className={clsx('hidden size-[34px] shrink-0 place-items-center rounded-[10px] transition-colors sm:grid', valor ? 'bg-brand-soft text-brand-ink' : 'bg-surface-2 text-ink-2')}
                            aria-hidden="true"
                        >
                            <Icone className="size-[17px]" />
                        </span>
                        <div className="min-w-0">
                            <dt className="text-xs text-muted">{rotulo}</dt>
                            <dd className="text-[14.5px] font-[550] [overflow-wrap:anywhere] first-letter:uppercase">
                                <AnimatePresence mode="wait" initial={false}>
                                    <motion.span
                                        // O nome muda a cada tecla: anima só quando aparece/some, não a cada letra.
                                        key={rotulo === 'Paciente' ? String(!!valor) : (valor ?? '—')}
                                        className="block"
                                        initial={{ opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -6 }}
                                        transition={{ duration: 0.2 }}
                                    >
                                        {valor ?? <span className="text-muted">—</span>}
                                    </motion.span>
                                </AnimatePresence>
                            </dd>
                        </div>
                    </div>
                ))}
            </dl>
            {!compacto && <p className="mt-2.5 text-[12.5px] text-muted max-lg:hidden">Prodente · {DENTISTA} · Januária – MG</p>}
        </aside>
    );
}
