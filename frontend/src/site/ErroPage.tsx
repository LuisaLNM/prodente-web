import { useEffect } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, CalendarPlus, SearchX } from 'lucide-react';
import clsx from 'clsx';
import './site.css';
import { Logo } from '../lib/Logo';
import { btn, eyebrow, wrap } from './components/ui';
import { TELEFONE, TELEFONE_HREF } from './components/constantes';

/*
 * Página "não encontrada" (erro 404) do site.
 * Aparece para qualquer endereço que não existe, em vez de mandar a pessoa
 * para a home sem explicação. Não é indexada pelo Google (meta robots).
 */
export default function ErroPage() {
    useEffect(() => {
        document.title = 'Página não encontrada · Prodente';
        const meta = document.createElement('meta');
        meta.name = 'robots';
        meta.content = 'noindex';
        document.head.appendChild(meta);
        return () => meta.remove();
    }, []);

    return (
        <>
            <header className="border-b border-line/70">
                <div className={clsx(wrap, 'flex h-16 items-center')}>
                    <Link to="/" aria-label="Prodente, página inicial" className="rounded-xl">
                        <Logo />
                    </Link>
                </div>
            </header>
            <main id="conteudo" className={clsx(wrap, 'grid min-h-[calc(100dvh-4rem)] place-items-center py-16')}>
                <div className="flex max-w-[520px] flex-col items-center text-center">
                    <span className="grid size-16 place-items-center rounded-full bg-brand-soft text-brand-ink">
                        <SearchX className="size-7" aria-hidden="true" />
                    </span>
                    <p className={clsx(eyebrow, 'mt-6')}>Erro 404</p>
                    <h1 className="mt-2 text-[clamp(28px,4vw,40px)] font-semibold tracking-tight text-ink">Página não encontrada</h1>
                    <p className="mt-3 text-base text-ink-2">
                        O endereço pode estar digitado errado ou a página mudou de lugar. Se precisar de ajuda, ligue para{' '}
                        <a href={TELEFONE_HREF} className="font-medium text-brand-ink underline underline-offset-[3px]">
                            {TELEFONE}
                        </a>
                        .
                    </p>
                    <div className="mt-8 flex flex-wrap justify-center gap-3">
                        <Link to="/" className={btn.fantasma()}>
                            <ArrowLeft className="size-4" aria-hidden="true" /> Ir para o início
                        </Link>
                        <Link to="/agendar" className={btn.primario()}>
                            <CalendarPlus className="size-4" aria-hidden="true" /> Agendar consulta
                        </Link>
                    </div>
                </div>
            </main>
        </>
    );
}
