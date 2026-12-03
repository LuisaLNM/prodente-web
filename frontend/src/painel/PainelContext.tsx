import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { AtendimentoDrawer } from './components/AtendimentoDrawer';
import { NovoAgendamentoModal, type PrefillAgendamento } from './components/NovoAgendamentoModal';

/**
 * "Atalhos" globais do painel: qualquer tela pode abrir a gaveta de um atendimento
 * ou a janela de novo agendamento sem precisar conhecer esses componentes.
 * (Context do React = valor compartilhado com todos os componentes de dentro.)
 */
type Painel = {
    abrirAtendimento: (id: number) => void;
    novoAgendamento: (prefill?: PrefillAgendamento) => void;
};

const Ctx = createContext<Painel | null>(null);

export function PainelProvider({ children }: { children: ReactNode }) {
    const [atendimento, setAtendimento] = useState<number | null>(null);
    const [novo, setNovo] = useState<{ aberto: boolean; prefill: PrefillAgendamento; sessao: number }>({ aberto: false, prefill: {}, sessao: 0 });

    const abrirAtendimento = useCallback((id: number) => setAtendimento(id), []);
    const novoAgendamento = useCallback((prefill: PrefillAgendamento = {}) => setNovo((n) => ({ aberto: true, prefill, sessao: n.sessao + 1 })), []);
    const valor = useMemo(() => ({ abrirAtendimento, novoAgendamento }), [abrirAtendimento, novoAgendamento]);

    return (
        <Ctx.Provider value={valor}>
            {children}
            <AtendimentoDrawer id={atendimento} onClose={() => setAtendimento(null)} />
            <NovoAgendamentoModal aberto={novo.aberto} prefill={novo.prefill} sessao={novo.sessao} onClose={() => setNovo((n) => ({ ...n, aberto: false }))} />
        </Ctx.Provider>
    );
}

export function usePainel() {
    const c = useContext(Ctx);
    if (!c) throw new Error('usePainel precisa estar dentro de <PainelProvider>');
    return c;
}
