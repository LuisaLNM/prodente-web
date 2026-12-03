import { Link } from 'react-router';
import clsx from 'clsx';
import { NomeProdente, Simbolo } from '../../lib/Logo';
import { DENTISTA, TELEFONE } from './constantes';
import { wrap } from './ui';

/*
 * Rodapé: assinatura completa da marca (lockup), links das políticas (LGPD),
 * acesso da equipe ao painel e crédito das imagens.
 */
const LEGAIS = [
    ['/privacidade', 'Política de Privacidade'],
    ['/termos', 'Termos de Uso'],
    ['/cancelamento', 'Cancelamento e remarcação'],
    ['/cookies', 'Cookies'],
] as const;

export function Rodape() {
    return (
        <footer className="mt-10 border-t border-line pb-14 pt-10 text-[13.5px] text-muted">
            <div className={clsx(wrap, 'flex flex-wrap items-center justify-between gap-8')}>
                <Link
                    to="/"
                    onClick={() => window.scrollTo({ top: 0 })}
                    aria-label="Prodente, página inicial"
                    className="inline-flex max-w-full items-center gap-4 rounded-[22px] bg-btn p-4 pr-6 text-on-btn sm:gap-[18px] sm:p-[22px] sm:pr-[30px]"
                >
                    <Simbolo className="size-[60px] shrink-0 sm:size-24" />
                    <span className="flex min-w-0 flex-col items-center gap-0.5 text-[11px] leading-snug sm:text-xs">
                        <NomeProdente className="mb-1.5 h-[19.3px] w-[150px] sm:h-[25.7px] sm:w-[200px]" />
                        <span className="tracking-[.12em]">CLÍNICA ODONTOLÓGICA</span>
                        <i>{DENTISTA}</i>
                        <span className="font-mono">{TELEFONE}</span>
                    </span>
                </Link>
                <nav aria-label="Documentos legais">
                    <ul className="grid gap-1.5">
                        {LEGAIS.map(([href, rotulo]) => (
                            <li key={href}>
                                <Link to={href} className="text-ink-2 underline-offset-4 hover:text-ink hover:underline">{rotulo}</Link>
                            </li>
                        ))}
                    </ul>
                </nav>
                <div className="grid gap-1.5">
                    <span>Prodente Clínica Odontológica · Januária – MG</span>
                    <span>Imagens ilustrativas: Unsplash</span>
                    <Link to="/painel/login" className="text-ink-2 underline-offset-4 hover:text-ink hover:underline">Acesso da equipe</Link>
                </div>
            </div>
        </footer>
    );
}
