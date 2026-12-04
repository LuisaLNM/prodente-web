import { Component, type ErrorInfo, type ReactNode } from 'react';

/*
 * "Rede de segurança" do React (Error Boundary).
 * Se alguma tela quebrar com um erro inesperado (ou o navegador não conseguir
 * baixar um pedaço do site depois de uma atualização), mostramos uma mensagem
 * amigável com "Recarregar" em vez de uma tela branca.
 * O detalhe técnico vai só para o console do navegador, nunca para a tela.
 */
export class ErroInesperado extends Component<{ children: ReactNode }, { erro: boolean }> {
    state = { erro: false };

    static getDerivedStateFromError() {
        return { erro: true };
    }

    componentDidCatch(erro: Error, info: ErrorInfo) {
        console.error('Erro inesperado na tela:', erro, info.componentStack);
    }

    render() {
        if (!this.state.erro) return this.props.children;

        return (
            <main role="alert" className="grid min-h-dvh place-items-center bg-bg px-6 text-center">
                <div className="flex max-w-[440px] flex-col items-center gap-3">
                    <p className="font-mark text-[11px] uppercase tracking-[.18em] text-brand-ink">Algo deu errado</p>
                    <h1 className="text-[28px] font-semibold tracking-tight text-ink">Não foi possível abrir esta tela</h1>
                    <p className="text-ink-2">Tente recarregar a página. Se o problema continuar, ligue para a clínica: (38) 3621-4822.</p>
                    <div className="mt-4 flex flex-wrap justify-center gap-3">
                        <button type="button" onClick={() => window.location.reload()} className="h-11 cursor-pointer rounded-full bg-btn px-6 font-medium text-on-btn">
                            Recarregar
                        </button>
                        <a href="/" className="inline-flex h-11 items-center rounded-full px-6 font-medium text-ink ring-1 ring-inset ring-line">
                            Ir para o início
                        </a>
                    </div>
                </div>
            </main>
        );
    }
}
