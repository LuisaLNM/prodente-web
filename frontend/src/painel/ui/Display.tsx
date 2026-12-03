import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { iniciais } from '../../lib/format';
import { STATUS_ROTULO, type Status } from '../../lib/types';

/* Peças visuais pequenas e reutilizáveis: pílulas, avatar, cartões, esqueletos, vazio. */

export type TomPill = 'agendado' | 'concluido' | 'faltou' | 'cancelado' | 'pendente' | 'pago' | 'neutro' | 'info' | 'brand';

const TOM: Record<TomPill, string> = {
    agendado: 'bg-info-soft text-info',
    info: 'bg-info-soft text-info',
    concluido: 'bg-ok-soft text-ok',
    pago: 'bg-ok-soft text-ok',
    brand: 'bg-brand-soft text-brand-ink',
    faltou: 'bg-danger-soft text-danger',
    cancelado: 'bg-danger-soft text-danger',
    pendente: 'bg-warn-soft text-warn',
    neutro: 'bg-surface-2 text-ink-2',
};

export function Pill({ tom = 'neutro', ponto = true, children, className }: { tom?: TomPill; ponto?: boolean; children: ReactNode; className?: string }) {
    return (
        <span className={clsx('inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap', TOM[tom], className)}>
            {ponto && <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />}
            {children}
        </span>
    );
}

export const tomStatus = (s: Status): TomPill => s.toLowerCase() as TomPill;

export function StatusPill({ status }: { status: Status }) {
    return <Pill tom={tomStatus(status)}>{STATUS_ROTULO[status]}</Pill>;
}

/** Cor da "trilha" (barrinha lateral) por status. */
export const RAIL: Record<Status, string> = {
    Agendado: 'bg-info',
    Concluido: 'bg-ok',
    Faltou: 'bg-danger',
    Cancelado: 'bg-danger',
};

export function Avatar({ nome, tamanho = 'md', className }: { nome: string; tamanho?: 'sm' | 'md' | 'lg'; className?: string }) {
    return (
        <span
            aria-hidden="true"
            className={clsx(
                'grid shrink-0 place-items-center rounded-full bg-brand-soft font-semibold text-brand-ink',
                tamanho === 'sm' && 'size-8 text-[11.5px]',
                tamanho === 'md' && 'size-9 text-[13px]',
                tamanho === 'lg' && 'size-14 text-lg',
                className,
            )}
        >
            {iniciais(nome.replace(/[^\p{L}\s]/gu, '')) || nome.slice(0, 1).toUpperCase()}
        </span>
    );
}

export function Card({ className, ...p }: ComponentProps<'section'>) {
    return <section className={clsx('min-w-0 rounded-card bg-surface p-5 ring-1 ring-line ring-inset', className)} {...p} />;
}

export function CardHeader({ titulo, sub, acao }: { titulo: ReactNode; sub?: ReactNode; acao?: ReactNode }) {
    return (
        <div className="mb-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
                <h2 className="text-base font-semibold">{titulo}</h2>
                {sub && <p className="text-[12.5px] text-muted">{sub}</p>}
            </div>
            {acao}
        </div>
    );
}

export function PageHeader({ titulo, sub, acoes }: { titulo: ReactNode; sub?: ReactNode; acoes?: ReactNode }) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
                <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] sm:text-[30px]">{titulo}</h1>
                {sub && <p className="mt-1 text-muted">{sub}</p>}
            </div>
            {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
        </div>
    );
}

/** Bloco cinza pulsando enquanto os dados carregam. */
export function Skeleton({ className }: { className?: string }) {
    return <span aria-hidden="true" className={clsx('block animate-pulse rounded-lg bg-surface-2', className)} />;
}

export function EmptyState({ icone: Icone, titulo, texto, acao, className }: { icone: LucideIcon; titulo: string; texto?: ReactNode; acao?: ReactNode; className?: string }) {
    return (
        <div className={clsx('flex flex-col items-center gap-2 px-6 py-12 text-center', className)}>
            <span className="mb-1 grid size-12 place-items-center rounded-2xl bg-surface-2 text-muted">
                <Icone className="size-6" aria-hidden="true" />
            </span>
            <p className="font-semibold">{titulo}</p>
            {texto && <p className="max-w-sm text-[13.5px] text-muted">{texto}</p>}
            {acao && <div className="mt-2">{acao}</div>}
        </div>
    );
}

/** Mensagem de erro com botão "Tentar de novo" (quando uma consulta à API falha). */
export function ErrorState({ mensagem, onRetry }: { mensagem: string; onRetry?: () => void }) {
    return (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-card bg-danger-soft px-6 py-8 text-center text-danger">
            <p className="font-medium">{mensagem}</p>
            {onRetry && (
                <button type="button" onClick={onRetry} className="cursor-pointer rounded-full bg-surface px-4 py-1.5 text-sm font-medium text-ink ring-1 ring-line">
                    Tentar de novo
                </button>
            )}
        </div>
    );
}

/** Pares "rótulo: valor" (fichas e detalhes). */
export function KV({ itens }: { itens: [ReactNode, ReactNode][] }) {
    return (
        <dl className="rounded-2xl bg-surface ring-1 ring-line ring-inset">
            {itens.map(([k, v], i) => (
                <div key={i} className="flex items-center justify-between gap-4 border-b border-line px-4 py-2.5 text-sm last:border-b-0">
                    <dt className="shrink-0 text-muted">{k}</dt>
                    <dd className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{v}</dd>
                </div>
            ))}
        </dl>
    );
}

export function SecTitulo({ children, acao }: { children: ReactNode; acao?: ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-[.08em] text-muted uppercase">{children}</h3>
            {acao}
        </div>
    );
}
