import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { AlertTriangle, Loader2, Search } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { api, type Paginado } from '../../lib/api';
import { idade, mascaraTelefone } from '../../lib/format';
import type { PacienteResumo } from '../../lib/types';
import { Avatar } from '../ui/Display';
import { useDebounce } from '../util';

/**
 * Busca de pacientes no topo do painel.
 * - AJAX com "debounce": só consulta GET /api/pacientes?busca= quando a pessoa para de digitar.
 * - Teclado: "/" foca a busca, ↑/↓ escolhem, Enter abre a ficha, Esc fecha.
 * - Padrão ARIA "combobox" para leitores de tela.
 */
export function BuscaGlobal() {
    const [texto, setTexto] = useState('');
    const [aberto, setAberto] = useState(false);
    const [ativo, setAtivo] = useState(0);
    const ref = useRef<HTMLInputElement>(null);
    const caixa = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();
    const idLista = useId();
    const termo = useDebounce(texto.trim(), 250);

    const q = useQuery({
        queryKey: ['pacientes', { busca: termo, por_pagina: 8 }],
        queryFn: async () => (await api.get<Paginado<PacienteResumo>>('/pacientes', { params: { busca: termo, por_pagina: 8 } })).data,
        enabled: termo.length >= 2,
        staleTime: 30_000,
    });
    const lista = termo.length >= 2 ? (q.data?.data ?? []) : [];

    // Atalho "/" (como no GitHub): foca a busca, exceto se a pessoa estiver digitando em outro campo.
    useEffect(() => {
        const fn = (e: KeyboardEvent) => {
            if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
            const t = e.target;
            if (t instanceof Element && t.closest('input,textarea,select,[contenteditable="true"]')) return;
            if (document.querySelector('[aria-modal="true"]')) return;
            e.preventDefault();
            ref.current?.focus();
        };
        document.addEventListener('keydown', fn);
        return () => document.removeEventListener('keydown', fn);
    }, []);

    // Fecha ao clicar fora.
    useEffect(() => {
        const fn = (e: MouseEvent) => {
            if (!caixa.current?.contains(e.target as Node)) setAberto(false);
        };
        document.addEventListener('mousedown', fn);
        return () => document.removeEventListener('mousedown', fn);
    }, []);

    useEffect(() => setAtivo(0), [termo]);

    const abrir = (p: PacienteResumo) => {
        setAberto(false);
        setTexto('');
        ref.current?.blur();
        navigate(`/painel/pacientes/${p.id}`);
    };

    const mostrar = aberto && termo.length >= 2;

    return (
        <div ref={caixa} className="relative min-w-0 flex-1 sm:max-w-[460px]">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
                ref={ref}
                type="search"
                role="combobox"
                aria-expanded={mostrar}
                aria-controls={idLista}
                aria-autocomplete="list"
                aria-activedescendant={mostrar && lista[ativo] ? `${idLista}-${ativo}` : undefined}
                aria-label="Buscar paciente por nome, CPF ou telefone"
                placeholder="Buscar paciente…"
                autoComplete="off"
                value={texto}
                onChange={(e) => {
                    setTexto(e.target.value);
                    setAberto(true);
                }}
                onFocus={() => setAberto(true)}
                onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setAberto(true);
                        setAtivo((i) => Math.min(i + 1, Math.max(lista.length - 1, 0)));
                    } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setAtivo((i) => Math.max(i - 1, 0));
                    } else if (e.key === 'Enter' && lista[ativo]) {
                        e.preventDefault();
                        abrir(lista[ativo]);
                    } else if (e.key === 'Escape') {
                        setAberto(false);
                        if (!texto) ref.current?.blur();
                    }
                }}
                className="h-[42px] w-full rounded-full bg-surface-2 pr-10 pl-10 text-[14.5px] outline-none placeholder:text-muted focus:bg-surface focus:ring-2 focus:ring-brand [&::-webkit-search-cancel-button]:hidden"
            />
            {q.isFetching && termo.length >= 2 ? (
                <Loader2 className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted" aria-hidden="true" />
            ) : (
                <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md px-1.5 font-mono text-[11px] text-muted ring-1 ring-line sm:block" aria-hidden="true">
                    /
                </kbd>
            )}

            <AnimatePresence>
                {mostrar && (
                    <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.15 }}
                        className="absolute inset-x-0 top-[calc(100%+8px)] z-40 max-h-[380px] overflow-y-auto rounded-2xl bg-surface p-1.5 shadow-float ring-1 ring-line"
                    >
                        <ul id={idLista} role="listbox" aria-label="Pacientes encontrados">
                            {lista.map((p, i) => (
                                <li
                                    key={p.id}
                                    id={`${idLista}-${i}`}
                                    role="option"
                                    aria-selected={i === ativo}
                                    onMouseEnter={() => setAtivo(i)}
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => abrir(p)}
                                    className={clsx('flex cursor-pointer items-center gap-3 rounded-xl p-2.5', i === ativo && 'bg-surface-2')}
                                >
                                    <Avatar nome={p.nome} tamanho="sm" />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-medium">{p.nome}</span>
                                        <small className="block truncate text-xs text-muted">
                                            {[p.cpfMascarado, p.telefone && mascaraTelefone(p.telefone), idade(p.dataNasc) != null && `${idade(p.dataNasc)} anos`].filter(Boolean).join(' · ')}
                                        </small>
                                    </span>
                                    {p.temAlerta && <AlertTriangle className="size-4 shrink-0 text-warn" aria-label="Possui alerta de saúde" />}
                                </li>
                            ))}
                        </ul>
                        {!q.isFetching && lista.length === 0 && <p className="px-3 py-4 text-center text-[13.5px] text-muted">Nenhum paciente encontrado para “{termo}”.</p>}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
