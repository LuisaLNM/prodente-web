import clsx from 'clsx';
import { AlertTriangle, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';

/*
 * Janelas sobrepostas do painel: Drawer (gaveta lateral), Modal (centro) e ConfirmDialog.
 * Acessibilidade:
 *  - role="dialog" + aria-modal + aria-labelledby (leitor de tela anuncia o título)
 *  - "focus trap": o Tab circula só dentro da janela aberta
 *  - Esc fecha; ao fechar, o foco volta para o botão que abriu
 */

const FOCAVEIS =
    'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Janelas abertas agora (a última do array é a que está "por cima"). */
const pilha: symbol[] = [];

function useFocusTrap(aberto: boolean, ref: RefObject<HTMLElement | null>, onClose: () => void) {
    const fechar = useRef(onClose);
    useEffect(() => {
        fechar.current = onClose;
    });
    useEffect(() => {
        if (!aberto) return;
        const eu = Symbol('janela');
        pilha.push(eu);
        const anterior = document.activeElement as HTMLElement | null;
        // espera um instante para o elemento existir/animar e foca o primeiro campo
        const t = window.setTimeout(() => {
            const el = ref.current;
            if (!el || el.contains(document.activeElement)) return;
            const alvo = el.querySelector<HTMLElement>('[data-autofocus]') ?? el.querySelector<HTMLElement>(FOCAVEIS) ?? el;
            alvo.focus();
        }, 40);
        // Esc no documento todo: fecha só a janela de cima (ex.: a confirmação, e não a gaveta atrás dela)
        const tecla = (e: globalThis.KeyboardEvent) => {
            if (pilha[pilha.length - 1] !== eu) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                fechar.current();
            } else if (e.key === 'Tab' && ref.current && !ref.current.contains(document.activeElement)) {
                // o foco escapou (ex.: clique fora): traz de volta para dentro
                e.preventDefault();
                ref.current.querySelector<HTMLElement>(FOCAVEIS)?.focus();
            }
        };
        document.addEventListener('keydown', tecla);
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden'; // a página de trás não rola
        return () => {
            window.clearTimeout(t);
            pilha.splice(pilha.indexOf(eu), 1);
            document.removeEventListener('keydown', tecla);
            document.body.style.overflow = overflow;
            if (anterior && document.contains(anterior)) anterior.focus();
        };
    }, [aberto, ref]);
}

/** Tab/Shift+Tab ficam presos dentro da janela (circulam do último para o primeiro campo). */
function tratarTeclas(e: KeyboardEvent<HTMLElement>, el: HTMLElement | null) {
    if (e.key !== 'Tab' || !el) return;
    e.stopPropagation();
    const lista = [...el.querySelectorAll<HTMLElement>(FOCAVEIS)].filter((x) => x.offsetParent !== null || x === document.activeElement);
    if (!lista.length) {
        e.preventDefault();
        return;
    }
    const primeiro = lista[0];
    const ultimo = lista[lista.length - 1];
    if (e.shiftKey && (document.activeElement === primeiro || document.activeElement === el)) {
        e.preventDefault();
        ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primeiro.focus();
    }
}

const EASE = [0.2, 0.8, 0.2, 1] as const;

type BaseProps = {
    aberto: boolean;
    onClose: () => void;
    titulo: ReactNode;
    children: ReactNode;
    rodape?: ReactNode;
    className?: string;
    /** Ícone/elemento extra ao lado do título */
    extra?: ReactNode;
};

/** Gaveta lateral (direita). Usada para detalhes de atendimento e formulários. */
export function Drawer({ aberto, onClose, titulo, children, rodape, className, extra }: BaseProps) {
    const ref = useRef<HTMLDivElement>(null);
    const id = useId();
    const reduz = useReducedMotion();
    useFocusTrap(aberto, ref, onClose);

    return createPortal(
        <AnimatePresence>
            {aberto && (
                <div className="fixed inset-0 z-[80]" key="drawer">
                    <motion.div
                        className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        onClick={onClose}
                        aria-hidden="true"
                    />
                    <motion.div
                        ref={ref}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={id}
                        tabIndex={-1}
                        onKeyDown={(e) => tratarTeclas(e, ref.current)}
                        className={clsx('absolute inset-y-0 right-0 flex w-full max-w-[560px] flex-col bg-bg shadow-float outline-none', className)}
                        initial={reduz ? { opacity: 0 } : { x: '100%' }}
                        animate={reduz ? { opacity: 1 } : { x: 0 }}
                        exit={reduz ? { opacity: 0 } : { x: '100%' }}
                        transition={{ duration: 0.42, ease: EASE }}
                    >
                        <header className="flex items-center gap-3 border-b border-line bg-surface px-5 py-4">
                            <h2 id={id} className="min-w-0 flex-1 truncate text-[17px] font-semibold">
                                {titulo}
                            </h2>
                            {extra}
                            <Button variante="subtle" tamanho="icon" onClick={onClose} aria-label="Fechar">
                                <X className="size-5" />
                            </Button>
                        </header>
                        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">{children}</div>
                        {rodape && <footer className="flex flex-wrap justify-end gap-2.5 border-t border-line bg-surface px-5 py-3.5">{rodape}</footer>}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>,
        document.body,
    );
}

/** Janela central. */
export function Modal({
    aberto,
    onClose,
    titulo,
    children,
    rodape,
    className,
    extra,
    largura = 'max-w-[640px]',
    papel = 'dialog',
    descricaoId,
}: BaseProps & { largura?: string; papel?: 'dialog' | 'alertdialog'; descricaoId?: string }) {
    const ref = useRef<HTMLDivElement>(null);
    const id = useId();
    const reduz = useReducedMotion();
    useFocusTrap(aberto, ref, onClose);

    return createPortal(
        <AnimatePresence>
            {aberto && (
                <div className="fixed inset-0 z-[90] grid place-items-center p-3 sm:p-6" key="modal">
                    <motion.div
                        className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        onClick={onClose}
                        aria-hidden="true"
                    />
                    <motion.div
                        ref={ref}
                        role={papel}
                        aria-modal="true"
                        aria-labelledby={id}
                        aria-describedby={descricaoId}
                        tabIndex={-1}
                        onKeyDown={(e) => tratarTeclas(e, ref.current)}
                        className={clsx('relative flex max-h-[calc(100dvh-24px)] w-full flex-col overflow-hidden rounded-panel bg-bg shadow-float outline-none', largura, className)}
                        initial={reduz ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={reduz ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
                        transition={{ duration: 0.3, ease: EASE }}
                    >
                        <header className="flex items-center gap-3 border-b border-line bg-surface px-5 py-4 sm:px-6">
                            <h2 id={id} className="min-w-0 flex-1 truncate text-[17px] font-semibold">
                                {titulo}
                            </h2>
                            {extra}
                            <Button variante="subtle" tamanho="icon" onClick={onClose} aria-label="Fechar">
                                <X className="size-5" />
                            </Button>
                        </header>
                        <div className="flex-1 overflow-y-auto p-5 sm:p-6">{children}</div>
                        {rodape && <footer className="flex flex-wrap justify-end gap-2.5 border-t border-line bg-surface px-5 py-3.5 sm:px-6">{rodape}</footer>}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>,
        document.body,
    );
}

/** Confirmação para ações destrutivas (excluir). Mostra o erro do servidor (ex.: 409) dentro da própria janela. */
export function ConfirmDialog({
    aberto,
    onClose,
    onConfirm,
    titulo,
    mensagem,
    confirmar = 'Excluir',
    carregando,
    erro,
}: {
    aberto: boolean;
    onClose: () => void;
    onConfirm: () => void;
    titulo: string;
    mensagem: ReactNode;
    confirmar?: string;
    carregando?: boolean;
    erro?: string | null;
}) {
    const desc = useId();
    return (
        <Modal
            aberto={aberto}
            onClose={onClose}
            titulo={titulo}
            largura="max-w-[440px]"
            papel="alertdialog"
            descricaoId={desc}
            rodape={
                <>
                    <Button variante="ghost" onClick={onClose} data-autofocus>
                        Cancelar
                    </Button>
                    <Button variante="danger-solid" onClick={onConfirm} carregando={carregando}>
                        {confirmar}
                    </Button>
                </>
            }
        >
            <div className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-danger-soft text-danger">
                    <AlertTriangle className="size-5" aria-hidden="true" />
                </span>
                <div id={desc} className="flex flex-col gap-3 text-[14.5px] text-ink-2">
                    <div>{mensagem}</div>
                    {erro && (
                        <p role="alert" className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-[13.5px] text-warn">
                            {erro}
                        </p>
                    )}
                </div>
            </div>
        </Modal>
    );
}
