import clsx from 'clsx';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

/**
 * Avisos rápidos ("Paciente salvo") que somem sozinhos.
 * Ficam numa região aria-live: o leitor de tela lê a mensagem sem mudar o foco.
 */
type TipoToast = 'ok' | 'erro' | 'info';
type Item = { id: number; texto: string; tipo: TipoToast };
type Fn = (texto: string, tipo?: TipoToast) => void;

const Ctx = createContext<Fn | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
    const [itens, setItens] = useState<Item[]>([]);
    const seq = useRef(0);
    const reduz = useReducedMotion();

    const remover = useCallback((id: number) => setItens((l) => l.filter((x) => x.id !== id)), []);
    const mostrar = useCallback<Fn>(
        (texto, tipo = 'ok') => {
            const id = ++seq.current;
            setItens((l) => [...l.slice(-3), { id, texto, tipo }]);
            window.setTimeout(() => remover(id), tipo === 'erro' ? 6000 : 3500);
        },
        [remover],
    );

    return (
        <Ctx.Provider value={mostrar}>
            {children}
            <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-[120] flex flex-col items-center gap-2 px-4">
                <AnimatePresence initial={false}>
                    {itens.map((t) => (
                        <motion.div
                            key={t.id}
                            layout={!reduz}
                            initial={{ opacity: 0, y: reduz ? 0 : 16, scale: reduz ? 1 : 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: reduz ? 0 : 8, scale: reduz ? 1 : 0.96 }}
                            transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
                            className="pointer-events-auto flex max-w-[min(440px,100%)] items-center gap-2.5 rounded-2xl bg-ink py-3 pr-2.5 pl-4 text-sm text-bg shadow-float"
                        >
                            {t.tipo === 'erro' ? (
                                <AlertCircle className="size-[18px] shrink-0 text-danger" aria-hidden="true" />
                            ) : (
                                <CheckCircle2 className={clsx('size-[18px] shrink-0', t.tipo === 'ok' ? 'text-brand' : 'text-info')} aria-hidden="true" />
                            )}
                            <span className="min-w-0 flex-1">{t.texto}</span>
                            <button type="button" onClick={() => remover(t.id)} className="grid size-7 cursor-pointer place-items-center rounded-full opacity-70 hover:opacity-100" aria-label="Fechar aviso">
                                <X className="size-4" />
                            </button>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
        </Ctx.Provider>
    );
}

export function useToast() {
    const c = useContext(Ctx);
    if (!c) throw new Error('useToast precisa estar dentro de <ToastProvider>');
    return c;
}
