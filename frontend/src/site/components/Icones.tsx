import type { SVGProps } from 'react';

/*
 * Ícones odontológicos desenhados no protótipo (o lucide-react não tem "dente").
 * Mesmo estilo do lucide: traço de 1.8, cantos arredondados, cor = currentColor.
 */
type P = SVGProps<SVGSVGElement>;

function Base({ children, className = 'size-5', ...p }: P) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className} {...p}>
            {children}
        </svg>
    );
}

export const IcDente = (p: P) => <Base {...p}><path d="M7.5 3c-2.8 0-4.5 2.2-4.5 5 0 2.4 1 3.6 1.6 5.6.7 2.4.8 7.4 3 7.4 1.9 0 1.9-5 4.4-5s2.5 5 4.4 5c2.2 0 2.3-5 3-7.4.6-2 1.6-3.2 1.6-5.6 0-2.8-1.7-5-4.5-5-2 0-2.8 1.2-4.5 1.2S9.5 3 7.5 3z" /></Base>;
export const IcLupa = (p: P) => <Base {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></Base>;
export const IcGota = (p: P) => <Base {...p}><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" /></Base>;
export const IcRaiz = (p: P) => <Base {...p}><path d="M7 3c-2.5 0-4 2-4 4.5 0 2.2 1 3.3 1.5 5M17 3c2.5 0 4 2 4 4.5 0 2.2-1 3.3-1.5 5" /><path d="M7 3c1.8 0 3 1 5 1s3.2-1 5-1M9 12l1 9M15 12l-1 9M12 8v6" /></Base>;
export const IcPinca = (p: P) => <Base {...p}><path d="M8 3c0 5 2 7 4 9M16 3c0 5-2 7-4 9M12 12l-4 9M12 12l4 9" /></Base>;
export const IcBrilho = (p: P) => <Base {...p}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" /></Base>;
export const IcCoroa = (p: P) => <Base {...p}><path d="M4 8l4 4 4-7 4 7 4-4-2 11H6z" /></Base>;
export const IcAlerta = (p: P) => <Base {...p}><path d="M12 3l9.5 17h-19z" /><path d="M12 10v4M12 17.2v.3" /></Base>;
export const IcPix = (p: P) => <Base {...p}><path d="M12 2.8l3.5 3.5-3.5 3.5-3.5-3.5zM12 14.2l3.5 3.5-3.5 3.5-3.5-3.5zM6.3 8.5l3.5 3.5-3.5 3.5L2.8 12zM17.7 8.5l3.5 3.5-3.5 3.5-3.5-3.5z" /></Base>;

/** Ícone de cada tipo de atendimento (pelo código). Tipos novos usam o dente. */
const POR_TIPO: Record<number, (p: P) => React.JSX.Element> = {
    1: IcLupa, 2: IcGota, 3: IcDente, 4: IcRaiz, 5: IcPinca, 6: IcBrilho, 7: IcCoroa, 8: IcAlerta,
};

export function IconeTipo({ codigo, ...p }: P & { codigo: number }) {
    const C = POR_TIPO[codigo] ?? IcDente;
    return <C {...p} />;
}
