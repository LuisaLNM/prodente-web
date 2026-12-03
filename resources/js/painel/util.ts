import { useQuery, type QueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { useEffect, useState } from 'react';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { api, errosDeValidacao, mensagemErro } from '../lib/api';
import { hora, parseYmd } from '../lib/format';
import type { Atendimento, Tipo } from '../lib/types';

/* Utilidades compartilhadas pelas telas do painel. */

/**
 * Mensagem de erro para mostrar na tela. Erros 5xx viram uma frase genérica:
 * detalhes internos do servidor (SQL, caminhos de arquivo) nunca aparecem para o usuário.
 */
export function msgErro(e: unknown): string {
    if (e instanceof AxiosError && (e.response?.status ?? 0) >= 500) return 'Erro interno no servidor. Tente novamente em instantes.';
    return mensagemErro(e);
}

/** Espera o usuário parar de digitar (ms) antes de devolver o valor — evita 1 requisição por tecla. */
export function useDebounce<T>(valor: T, ms = 300) {
    const [v, setV] = useState(valor);
    useEffect(() => {
        const t = window.setTimeout(() => setV(valor), ms);
        return () => window.clearTimeout(t);
    }, [valor, ms]);
    return v;
}

/** Lista de tipos de atendimento (AJAX: GET /api/tipos). Fica em cache e é compartilhada por todas as telas. */
export function useTipos() {
    return useQuery({
        queryKey: ['tipos'],
        queryFn: async () => (await api.get<{ data: Tipo[] }>('/tipos')).data.data,
        staleTime: 5 * 60_000,
    });
}

/**
 * Depois de criar/alterar/excluir um atendimento, marca como "velhas" todas as consultas
 * que podem mostrar esse atendimento: o TanStack Query busca de novo na API sozinho.
 */
export function invalidarAtendimentos(qc: QueryClient) {
    for (const k of ['atendimentos', 'atendimento', 'dashboard', 'paciente', 'pacientes', 'horarios']) {
        qc.invalidateQueries({ queryKey: [k] });
    }
}

/**
 * Coloca os erros 422 do servidor nos campos do formulário (react-hook-form).
 * Devolve uma mensagem "geral" para mostrar quando o erro não é de um campo conhecido.
 */
export function aplicarErrosServidor<T extends FieldValues>(e: unknown, setError: UseFormSetError<T>, campos: readonly string[]): string | null {
    const erros = errosDeValidacao(e);
    const chaves = Object.keys(erros);
    if (!chaves.length) return msgErro(e);
    const soltos: string[] = [];
    for (const k of chaves) {
        if (campos.includes(k)) setError(k as Path<T>, { type: 'server', message: erros[k][0] });
        else soltos.push(erros[k][0]);
    }
    return soltos.length ? soltos.join(' ') : null;
}

/** "há 5 min", "ontem", "há 3 dias"... */
export function tempoRelativo(iso: string | null | undefined) {
    if (!iso) return '—';
    const d = new Date(iso.length <= 16 ? iso + ':00' : iso);
    const s = Math.round((Date.now() - d.getTime()) / 1000);
    if (s < 0) return 'agora';
    if (s < 60) return 'agora mesmo';
    const m = Math.round(s / 60);
    if (m < 60) return `há ${m} min`;
    const h = Math.round(m / 60);
    if (h < 24) return `há ${h} h`;
    const dias = Math.round(h / 24);
    if (dias === 1) return 'ontem';
    if (dias < 30) return `há ${dias} dias`;
    return d.toLocaleDateString('pt-BR');
}

/** Data e hora curtas: "02/12/2026 14:30". */
export const dataHoraBR = (s: string | null | undefined) => {
    if (!s) return '—';
    const d = parseYmd(s);
    return `${d.toLocaleDateString('pt-BR')} ${s.length > 10 ? hora(s.replace(' ', 'T')) : ''}`.trim();
};

/** Minutos desde 00:00 de um "YYYY-MM-DDTHH:mm". */
export const minutos = (dataHora: string) => Number(dataHora.slice(11, 13)) * 60 + Number(dataHora.slice(14, 16));
export const hm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** Fim do atendimento (usa "fim" da API ou calcula pela duração do tipo). */
export const fimMin = (a: Atendimento) => (a.fim ? minutos(a.fim) : minutos(a.dataHora) + (a.tipo?.duracao ?? 30));

/** Próximo dia útil (pula domingo) a partir de amanhã. */
export function proximoDiaUtil(base = new Date()) {
    const d = new Date(base);
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    return d;
}

/** Primeiro nome (para saudação). Mantém o título: "Dr. Richard Silva" -> "Dr. Richard". */
export const primeiroNome = (n: string) => {
    const p = n.trim().split(/\s+/);
    return /^dra?\.?$/i.test(p[0] ?? '') && p[1] ? `${p[0]} ${p[1]}` : (p[0] ?? n);
};

/** Hora atual que se atualiza sozinha (a cada 30 s) — para a linha do "agora" e o "em atendimento". */
export function useAgora(intervalo = 30_000) {
    const [agora, setAgora] = useState(() => new Date());
    useEffect(() => {
        const t = window.setInterval(() => setAgora(new Date()), intervalo);
        return () => window.clearInterval(t);
    }, [intervalo]);
    return agora;
}
