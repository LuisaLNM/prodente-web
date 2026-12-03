import clsx from 'clsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Skeleton } from './Display';

/* Tabela padrão do painel (rolagem horizontal no celular). */

export function Tabela({ children, className, minW = 'min-w-[760px]', label }: { children: ReactNode; className?: string; minW?: string; label: string }) {
    return (
        <div className={clsx('overflow-x-auto rounded-card bg-surface ring-1 ring-line ring-inset', className)}>
            <table className={clsx('w-full border-collapse text-sm', minW)} aria-label={label}>
                {children}
            </table>
        </div>
    );
}

export function Th({ className, direita, ...p }: ComponentProps<'th'> & { direita?: boolean }) {
    return (
        <th
            scope="col"
            className={clsx('border-b border-line px-4 py-3 text-xs font-semibold tracking-[.04em] whitespace-nowrap text-muted uppercase', direita ? 'text-right' : 'text-left', className)}
            {...p}
        />
    );
}

export function Td({ className, direita, ...p }: ComponentProps<'td'> & { direita?: boolean }) {
    return <td className={clsx('border-b border-line px-4 py-3 align-middle', direita && 'text-right', className)} {...p} />;
}

/**
 * Linha clicável que também funciona pelo teclado (Tab para chegar, Enter/Espaço para abrir).
 */
export function LinhaClicavel({ onAbrir, className, children, rotulo }: { onAbrir: () => void; className?: string; children: ReactNode; rotulo: string }) {
    return (
        <tr
            tabIndex={0}
            aria-label={rotulo}
            onClick={onAbrir}
            onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onAbrir();
                }
            }}
            className={clsx('cursor-pointer transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-offset-[-2px] [&:last-child>td]:border-b-0', className)}
        >
            {children}
        </tr>
    );
}

export function LinhasSkeleton({ colunas, linhas = 6 }: { colunas: number; linhas?: number }) {
    return (
        <>
            {Array.from({ length: linhas }, (_, i) => (
                <tr key={i}>
                    {Array.from({ length: colunas }, (_, j) => (
                        <Td key={j}>
                            <Skeleton className={clsx('h-4', j === 0 ? 'w-40' : 'w-20')} />
                        </Td>
                    ))}
                </tr>
            ))}
        </>
    );
}

export function LinhaVazia({ colunas, children }: { colunas: number; children: ReactNode }) {
    return (
        <tr>
            <td colSpan={colunas} className="px-4">
                {children}
            </td>
        </tr>
    );
}

/** Paginação simples: "Página X de Y" + anterior/próxima. */
export function Paginacao({ pagina, ultima, total, onPagina, rotulo = 'registros' }: { pagina: number; ultima: number; total: number; onPagina: (p: number) => void; rotulo?: string }) {
    if (total === 0) return null;
    return (
        <nav aria-label="Paginação" className="flex flex-wrap items-center justify-between gap-3 text-[13.5px] text-muted">
            <span className="tabular">
                {total} {rotulo} · página {pagina} de {ultima}
            </span>
            <div className="flex gap-1.5">
                <button
                    type="button"
                    onClick={() => onPagina(pagina - 1)}
                    disabled={pagina <= 1}
                    className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full bg-surface px-3 text-ink ring-1 ring-line ring-inset hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-45"
                >
                    <ChevronLeft className="size-4" aria-hidden="true" /> Anterior
                </button>
                <button
                    type="button"
                    onClick={() => onPagina(pagina + 1)}
                    disabled={pagina >= ultima}
                    className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full bg-surface px-3 text-ink ring-1 ring-line ring-inset hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-45"
                >
                    Próxima <ChevronRight className="size-4" aria-hidden="true" />
                </button>
            </div>
        </nav>
    );
}
