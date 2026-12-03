import { createContext, useContext, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, csrf } from './api';
import type { UsuarioLogado } from './types';

/**
 * Estado de login no React.
 * IMPORTANTE: isto é só para a interface (mostrar/esconder telas). Quem realmente
 * protege os dados é o servidor: toda rota /api do painel exige sessão válida.
 */
type Auth = {
    usuario: UsuarioLogado | null;
    carregando: boolean;
    entrar: (login: string, senha: string, turnstile?: string) => Promise<void>;
    sair: () => Promise<void>;
};

const Ctx = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const qc = useQueryClient();
    const me = useQuery({
        queryKey: ['me'],
        queryFn: async () => {
            try {
                const r = await api.get<{ usuario: UsuarioLogado }>('/me');
                return r.data.usuario;
            } catch {
                return null; // 401 = não está logado
            }
        },
        staleTime: 60_000,
        retry: false,
    });

    const entrar = async (login: string, senha: string, turnstile?: string) => {
        await csrf();
        const r = await api.post<{ usuario: UsuarioLogado }>('/login', { login, senha, turnstile });
        qc.setQueryData(['me'], r.data.usuario);
    };

    const sair = async () => {
        await api.post('/logout').catch(() => {});
        qc.setQueryData(['me'], null); // a tela já sabe que ninguém está logado
        // apaga da memória tudo o mais que foi carregado (dados de pacientes)
        qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
    };

    return <Ctx.Provider value={{ usuario: me.data ?? null, carregando: me.isLoading, entrar, sair }}>{children}</Ctx.Provider>;
}

export function useAuth() {
    const c = useContext(Ctx);
    if (!c) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
    return c;
}
