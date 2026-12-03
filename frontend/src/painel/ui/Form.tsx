import clsx from 'clsx';
import { useId, type ComponentProps, type ReactNode } from 'react';

/*
 * Campos de formulário. Cada <Field> liga o <label> ao campo (htmlFor/id) e
 * mostra a dica ou o erro logo abaixo (aria-describedby + aria-invalid).
 * O erro pode vir do zod (no navegador) ou do servidor (422) — o servidor é quem manda.
 */

export const inputCls =
    'h-11 w-full rounded-xl bg-surface px-3.5 text-[14.5px] text-ink ring-1 ring-line ring-inset outline-none transition placeholder:text-muted ' +
    'focus:ring-2 focus:ring-brand disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-ink-2 aria-[invalid=true]:ring-danger';

type FieldProps = {
    label: ReactNode;
    erro?: string;
    dica?: ReactNode;
    className?: string;
    opcional?: boolean;
    /** Recebe o id e as props de acessibilidade para colocar no campo. */
    children: (p: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => ReactNode;
};

export function Field({ label, erro, dica, className, opcional, children }: FieldProps) {
    const id = useId();
    const desc = erro || dica ? `${id}-d` : undefined;
    return (
        <div className={clsx('flex min-w-0 flex-col gap-1.5', className)}>
            <label htmlFor={id} className="text-[13px] font-medium text-ink-2">
                {label}
                {opcional && <span className="font-normal text-muted"> (opcional)</span>}
            </label>
            {children({ id, 'aria-invalid': erro ? true : undefined, 'aria-describedby': desc })}
            {erro ? (
                <p id={desc} className="text-[12.5px] text-danger" role="alert">
                    {erro}
                </p>
            ) : dica ? (
                <p id={desc} className="text-[12.5px] text-muted">
                    {dica}
                </p>
            ) : null}
        </div>
    );
}

export function Input({ className, ...p }: ComponentProps<'input'>) {
    return <input className={clsx(inputCls, className)} {...p} />;
}

export function Textarea({ className, ...p }: ComponentProps<'textarea'>) {
    return <textarea className={clsx(inputCls, 'h-auto min-h-24 resize-y py-2.5 leading-relaxed', className)} {...p} />;
}

// Setinha do <select> (inline para não depender de classe com URL)
const setaStyle = {
    backgroundImage:
        "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2373837C' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
    backgroundSize: '12px',
    backgroundPosition: 'right 14px center',
    backgroundRepeat: 'no-repeat',
} as const;
const setaSelect = 'appearance-none pr-9';

export function Select({ className, ...p }: ComponentProps<'select'>) {
    return <select className={clsx(inputCls, setaSelect, 'cursor-pointer', className)} style={setaStyle} {...p} />;
}

/** Select pequeno e arredondado (filtros das listas). */
export function SelectPill({ className, ...p }: ComponentProps<'select'>) {
    return (
        <select
            className={clsx('h-10 cursor-pointer rounded-full bg-surface pl-4 text-[13.5px] text-ink ring-1 ring-line ring-inset outline-none focus:ring-2 focus:ring-brand', setaSelect, className)}
            style={setaStyle}
            {...p}
        />
    );
}

/**
 * Campo de dinheiro: o usuário digita só números e o valor "anda" pelos centavos
 * (1 → 0,01 · 15000 → 150,00). Guarda um número (ou null se vazio).
 */
export function MoneyInput({
    value,
    onChange,
    className,
    ...rest
}: Omit<ComponentProps<'input'>, 'value' | 'onChange'> & { value: number | null; onChange: (v: number | null) => void }) {
    const texto = value == null ? '' : value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (
        <div className={clsx('relative', className)}>
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[14.5px] text-muted">R$</span>
            <input
                {...rest}
                inputMode="numeric"
                autoComplete="off"
                className={clsx(inputCls, 'pl-10 font-mono tabular')}
                value={texto}
                placeholder="0,00"
                onChange={(e) => {
                    const d = e.target.value.replace(/\D/g, '').slice(0, 9);
                    onChange(d === '' ? null : Number(d) / 100);
                }}
            />
        </div>
    );
}

/** Interruptor liga/desliga (role="switch" para leitores de tela). */
export function Switch({
    checked,
    onChange,
    label,
    disabled,
    id,
}: {
    checked: boolean;
    onChange: (v: boolean) => void;
    label: string;
    disabled?: boolean;
    id?: string;
}) {
    return (
        <button
            id={id}
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={(e) => {
                e.stopPropagation();
                onChange(!checked);
            }}
            className={clsx(
                'relative h-[26px] w-[44px] shrink-0 cursor-pointer rounded-full transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60',
                checked ? 'bg-brand' : 'bg-line',
            )}
        >
            <span
                className={clsx(
                    'absolute top-[3px] left-[3px] size-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,.25)] transition-transform duration-300 ease-out-soft',
                    checked && 'translate-x-[18px]',
                )}
            />
        </button>
    );
}

/** Controle segmentado (grupo de botões em que só um fica marcado). */
export function Segmented<T extends string>({
    opcoes,
    valor,
    onChange,
    label,
    className,
}: {
    opcoes: { valor: T; rotulo: ReactNode }[];
    valor: T;
    onChange: (v: T) => void;
    label: string;
    className?: string;
}) {
    return (
        <div role="radiogroup" aria-label={label} className={clsx('inline-flex flex-wrap gap-0.5 rounded-full bg-surface-2 p-[3px]', className)}>
            {opcoes.map((o) => (
                <button
                    key={o.valor}
                    type="button"
                    role="radio"
                    aria-checked={o.valor === valor}
                    onClick={() => onChange(o.valor)}
                    className={clsx(
                        'h-8 cursor-pointer rounded-full px-3.5 text-[13px] font-medium transition duration-200',
                        o.valor === valor ? 'bg-surface text-ink shadow-soft' : 'text-ink-2 hover:text-ink',
                    )}
                >
                    {o.rotulo}
                </button>
            ))}
        </div>
    );
}

/** Botão do tipo "chip" (tipos de atendimento, horários, métodos de pagamento). */
export function Chip({ ativo, className, ...p }: ComponentProps<'button'> & { ativo?: boolean }) {
    return (
        <button
            type="button"
            aria-pressed={ativo}
            className={clsx(
                'inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-[13.5px] font-medium transition duration-150 disabled:cursor-not-allowed disabled:opacity-45',
                ativo ? 'bg-btn text-on-btn shadow-soft' : 'bg-surface text-ink ring-1 ring-line ring-inset hover:bg-surface-2',
                className,
            )}
            {...p}
        />
    );
}
