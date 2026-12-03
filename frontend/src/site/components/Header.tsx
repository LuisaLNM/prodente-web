import { useState } from 'react';
import { Link } from 'react-router';
import { motion, useMotionValueEvent, useScroll } from 'motion/react';
import clsx from 'clsx';
import { Logo } from '../../lib/Logo';
import { rolarPara } from './rolagem';
import { btn, wrap } from './ui';

/*
 * Cabeçalho fixo de "vidro" (fundo translúcido + desfoque) do site.
 * Os links do menu são âncoras (#tratamentos...) que rolam até a seção.
 * Uma barra fina embaixo mostra o progresso da leitura da página (scaleX = só transform).
 */
const LINKS = [
    ['tratamentos', 'Tratamentos'],
    ['sobre', 'Dr. Richard'],
    ['como', 'Como agendar'],
    ['clinica', 'A clínica'],
] as const;

export function Header() {
    const { scrollY, scrollYProgress } = useScroll();
    const [rolou, setRolou] = useState(false);
    useMotionValueEvent(scrollY, 'change', (v) => setRolou(v > 8));

    return (
        <header
            className={clsx(
                'sticky top-0 z-50 border-b bg-glass backdrop-blur-xl backdrop-saturate-150 transition-[border-color,box-shadow] duration-300',
                rolou ? 'border-line/70 shadow-[0_8px_30px_-18px_rgb(8_30_20/.35)]' : 'border-transparent',
            )}
        >
            <div className={clsx(wrap, 'flex h-16 items-center gap-6')}>
                <Link to="/" aria-label="Prodente, página inicial" className="rounded-xl" onClick={() => window.scrollTo({ top: 0 })}>
                    <Logo />
                </Link>
                <nav aria-label="Seções do site" className="ml-auto hidden md:block">
                    <ul className="flex gap-1">
                        {LINKS.map(([id, rotulo]) => (
                            <li key={id}>
                                <a
                                    href={`#${id}`}
                                    onClick={(e) => { e.preventDefault(); rolarPara(id); history.replaceState(null, '', `#${id}`); }}
                                    className="rounded-full px-3 py-2 text-sm text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
                                >
                                    {rotulo}
                                </a>
                            </li>
                        ))}
                    </ul>
                </nav>
                <Link to="/agendar" className={clsx(btn.primario('sm'), 'ml-auto md:ml-0')}>
                    Agendar consulta
                </Link>
            </div>
            <motion.div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px origin-left bg-brand" style={{ scaleX: scrollYProgress }} />
        </header>
    );
}
