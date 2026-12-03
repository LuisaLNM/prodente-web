import clsx from 'clsx';

/*
 * Classes de botão do site (mesmo visual do protótipo: pílula, sombra verde no primário).
 * São só strings do Tailwind, então servem tanto para <button> quanto para <Link>/<a>.
 */
const base =
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-[550] transition duration-200 ease-out-soft active:scale-[.97] disabled:pointer-events-none disabled:opacity-45';

export const btn = {
    primario: (tam: 'sm' | 'md' | 'lg' = 'md') =>
        clsx(base, 'bg-btn text-on-btn shadow-[0_6px_18px_-6px_color-mix(in_srgb,var(--c-brand)_70%,transparent)] hover:brightness-110', tamanho(tam)),
    fantasma: (tam: 'sm' | 'md' | 'lg' = 'md') =>
        clsx(base, 'bg-surface text-ink shadow-[inset_0_0_0_1px_var(--c-line)] hover:bg-surface-2', tamanho(tam)),
    icone: 'inline-grid size-10 shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink disabled:pointer-events-none disabled:opacity-30',
};

function tamanho(t: 'sm' | 'md' | 'lg') {
    return t === 'sm' ? 'h-9 px-4 text-[13.5px]' : t === 'lg' ? 'h-[52px] px-[26px] text-base' : 'h-11 px-5 text-[15px]';
}

/** Rótulo pequeno em caixa alta com a fonte da marca (Michroma). */
export const eyebrow = 'font-mark text-[11px] uppercase tracking-[.18em] text-brand-ink';

/** Largura máxima do conteúdo + margens laterais seguras (notch do iPhone). */
export const wrap = 'mx-auto w-full max-w-[1180px] px-5 sm:px-6';
