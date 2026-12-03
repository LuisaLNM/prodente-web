import clsx from 'clsx';
import { Loader2 } from 'lucide-react';
import type { ComponentProps } from 'react';

/**
 * Botão padrão do painel.
 * - variante: primary (verde escuro), ghost (contorno), danger (vermelho), subtle (sem borda)
 * - carregando: mostra um spinner e desabilita (evita clique duplo = requisição duplicada)
 */
type Variante = 'primary' | 'ghost' | 'danger' | 'subtle' | 'danger-solid';
type Tamanho = 'sm' | 'md' | 'lg' | 'icon';

const VAR: Record<Variante, string> = {
    primary: 'bg-btn text-on-btn hover:brightness-110 shadow-soft',
    ghost: 'bg-surface text-ink ring-1 ring-inset ring-line hover:bg-surface-2',
    danger: 'bg-danger-soft text-danger hover:brightness-95',
    'danger-solid': 'bg-danger text-on-btn hover:brightness-110',
    subtle: 'text-ink-2 hover:bg-surface-2 hover:text-ink',
};
const TAM: Record<Tamanho, string> = {
    sm: 'h-9 px-3.5 text-[13px] gap-1.5',
    md: 'h-10 px-4 text-sm gap-2',
    lg: 'h-12 px-6 text-[15px] gap-2',
    icon: 'size-9 justify-center',
};

export type ButtonProps = ComponentProps<'button'> & { variante?: Variante; tamanho?: Tamanho; carregando?: boolean };

export function Button({ variante = 'primary', tamanho = 'md', carregando, className, children, disabled, type = 'button', ...rest }: ButtonProps) {
    return (
        <button
            type={type}
            disabled={disabled || carregando}
            aria-busy={carregando || undefined}
            className={clsx(
                'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-medium whitespace-nowrap transition duration-200 ease-out-soft select-none',
                'active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-55',
                VAR[variante],
                TAM[tamanho],
                className,
            )}
            {...rest}
        >
            {carregando && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {children}
        </button>
    );
}
