import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { DiaCalendario, Tipo } from '../../lib/types';

/*
 * Consultas AJAX do site público (TanStack Query guarda em cache e evita repetir pedidos).
 * Só endpoints /api/publico/*: não exigem login e nunca devolvem dados de pacientes.
 */

export type Calendario = {
    dias: Record<string, DiaCalendario>;
    proximo: { data: string; hora: string } | null;
    janelaDias: number;
    expediente: Record<string, [number, number][]>;
};

export type Horarios = {
    horarios: string[];
    ocupados: [string, string][];
    expediente?: [string, string][];
};

/** Tipos de atendimento ativos (a lista muda pouco: 5 min de cache). */
export function useTipos() {
    return useQuery({
        queryKey: ['publico', 'tipos'],
        queryFn: async () => (await api.get<{ data: Tipo[] }>('/publico/tipos')).data.data,
        staleTime: 5 * 60_000,
    });
}

/** Mapa de dias de um mês (livre / poucos / lotado / fechado) + próximo horário livre. */
export function useCalendario(tipo: number | null, mes: string) {
    return useQuery({
        queryKey: ['publico', 'calendario', tipo, mes],
        queryFn: async () => (await api.get<Calendario>('/publico/calendario', { params: { tipo, mes } })).data,
        enabled: tipo != null,
        staleTime: 30_000,
        placeholderData: (anterior) => anterior, // mantém o mês anterior na tela enquanto carrega o próximo
    });
}

/** Horários livres e blocos ocupados de um dia (sem nome de paciente: só início/fim). */
export function useHorarios(tipo: number | null, data: string | null) {
    return useQuery({
        queryKey: ['publico', 'horarios', tipo, data],
        queryFn: async () => (await api.get<Horarios>('/publico/horarios', { params: { tipo, data } })).data,
        enabled: tipo != null && data != null,
        staleTime: 15_000,
    });
}

/** Cidades por UF (arquivo estático do próprio site, lista do IBGE). */
export function useCidades() {
    return useQuery({
        queryKey: ['cidades'],
        queryFn: async () => {
            const r = await fetch('/data/cidades.json');
            if (!r.ok) throw new Error('cidades');
            return (await r.json()) as Record<string, string[]>;
        },
        staleTime: Infinity,
    });
}

/** "Limpeza (profilaxia)" -> "limpeza": nome curto para botões. */
export const nomeCurto = (nome: string) => nome.split(' (')[0].toLowerCase();
