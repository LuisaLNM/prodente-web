import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, Search } from 'lucide-react';
import clsx from 'clsx';
import { normalizar } from './schema';

/*
 * Peças de formulário acessíveis: rótulo ligado ao campo (htmlFor/id),
 * mensagem de erro ligada por aria-describedby e aria-invalid quando há erro,
 * para o leitor de tela anunciar o problema junto com o campo.
 */

export const classeInput = (erro?: boolean) =>
    clsx(
        'h-[46px] w-full rounded-xl border-0 bg-surface px-3.5 text-[15px] text-ink transition-shadow placeholder:text-muted/70',
        'focus:outline-none',
        erro ? 'shadow-[inset_0_0_0_2px_var(--c-danger)]' : 'shadow-[inset_0_0_0_1px_var(--c-line)] focus:shadow-[inset_0_0_0_2px_var(--c-brand)]',
    );

export function Campo({
    id, rotulo, erro, opcional, dica, className, children,
}: { id: string; rotulo: string; erro?: string; opcional?: boolean; dica?: ReactNode; className?: string; children: ReactNode }) {
    return (
        <div className={clsx('flex min-w-0 flex-col gap-1.5', className)}>
            <label htmlFor={id} className="text-[13px] font-[550] text-ink-2">
                {rotulo} {opcional && <span className="font-normal text-muted">(opcional)</span>}
            </label>
            {children}
            {dica && !erro && <span id={`${id}-dica`} className="text-[12.5px] text-muted">{dica}</span>}
            {erro && <span id={`${id}-erro`} className="text-[12.5px] text-danger">{erro}</span>}
        </div>
    );
}

/** Atributos ARIA padrão para um input dentro de <Campo>. */
export const aria = (id: string, erro?: string, dica?: boolean) => ({
    id,
    'aria-invalid': erro ? true : undefined,
    'aria-describedby': erro ? `${id}-erro` : dica ? `${id}-dica` : undefined,
});

/**
 * Combobox de cidade (padrão ARIA 1.2 "combobox com lista"):
 * digita → filtra as cidades da UF escolhida (sem diferenciar acentos),
 * setas ↑ ↓ navegam, Enter escolhe, Esc fecha. Mostra no máximo 80 sugestões.
 */
export function CidadeCombo({
    id, valor, onChange, cidades, uf, erro, onBlur,
}: { id: string; valor: string; onChange: (v: string) => void; cidades: string[] | undefined; uf: string; erro?: string; onBlur?: () => void }) {
    const lista = useId();
    const [aberta, setAberta] = useState(false);
    const [ativo, setAtivo] = useState(-1);
    const ulRef = useRef<HTMLUListElement>(null);

    const q = normalizar(valor);
    const opcoes = useMemo(() => {
        if (!cidades) return [];
        const comeca: string[] = [];
        const contem: string[] = [];
        for (const c of cidades) {
            const n = normalizar(c);
            if (!q || n.startsWith(q)) comeca.push(c);
            else if (n.includes(q)) contem.push(c);
        }
        return comeca.concat(contem).slice(0, 80);
    }, [cidades, q]);
    const valida = !!cidades?.some((c) => normalizar(c) === q);

    const escolher = (c: string) => { onChange(c); setAberta(false); setAtivo(-1); };
    const mover = (k: number) => {
        setAtivo(k);
        ulRef.current?.querySelector(`[data-i="${k}"]`)?.scrollIntoView({ block: 'nearest' });
    };

    return (
        <div className="relative">
            <input
                {...aria(id, erro, true)}
                className={clsx(classeInput(!!erro), 'pr-10')}
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={aberta}
                aria-controls={lista}
                aria-activedescendant={aberta && ativo >= 0 ? `${lista}-${ativo}` : undefined}
                autoComplete="off"
                spellCheck={false}
                placeholder="Digite para buscar a cidade"
                value={valor}
                onChange={(e) => { onChange(e.target.value); setAberta(true); setAtivo(e.target.value ? 0 : -1); }}
                onFocus={() => setAberta(true)}
                onBlur={() => {
                    setAberta(false);
                    // Corrige maiúsculas/acentos se o texto bate com uma cidade da lista ("januaria" -> "Januária").
                    const igual = cidades?.find((c) => normalizar(c) === q);
                    if (igual && igual !== valor) onChange(igual);
                    onBlur?.();
                }}
                onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') { e.preventDefault(); setAberta(true); mover(Math.min(opcoes.length - 1, ativo + 1)); }
                    else if (e.key === 'ArrowUp') { e.preventDefault(); mover(Math.max(0, ativo - 1)); }
                    else if (e.key === 'Enter' && aberta && opcoes[Math.max(0, ativo)]) { e.preventDefault(); escolher(opcoes[Math.max(0, ativo)]); }
                    else if (e.key === 'Escape' && aberta) { e.preventDefault(); setAberta(false); }
                }}
            />
            {valida ? (
                <Check className="pointer-events-none absolute right-3.5 top-[23px] size-[18px] -translate-y-1/2 text-brand-ink" aria-hidden="true" />
            ) : (
                <Search className="pointer-events-none absolute right-3.5 top-[23px] size-[18px] -translate-y-1/2 text-muted" aria-hidden="true" />
            )}
            <ul
                ref={ulRef}
                id={lista}
                role="listbox"
                aria-label={`Cidades de ${uf}`}
                hidden={!aberta}
                className="absolute inset-x-0 top-[calc(100%+6px)] z-20 max-h-[264px] overflow-auto rounded-[14px] bg-surface p-1.5 shadow-[var(--shadow-float),inset_0_0_0_1px_var(--c-line)]"
                data-lenis-prevent
            >
                {!cidades ? (
                    <li className="px-3 py-2 text-sm text-muted">Carregando cidades…</li>
                ) : opcoes.length === 0 ? (
                    <li className="px-3 py-2 text-sm text-muted">Nenhuma cidade em {uf} com “{valor}”.</li>
                ) : (
                    opcoes.map((c, k) => (
                        <li
                            key={c}
                            id={`${lista}-${k}`}
                            data-i={k}
                            role="option"
                            aria-selected={k === ativo}
                            onMouseDown={(e) => { e.preventDefault(); escolher(c); }}
                            onMouseMove={() => setAtivo(k)}
                            className={clsx('flex cursor-pointer items-center justify-between gap-2 rounded-[9px] px-3 py-2 text-[14.5px]', k === ativo && 'bg-brand-soft')}
                        >
                            <span>{c}</span>
                            <small className="font-mono text-[11.5px] text-muted">{uf}</small>
                        </li>
                    ))
                )}
            </ul>
        </div>
    );
}
