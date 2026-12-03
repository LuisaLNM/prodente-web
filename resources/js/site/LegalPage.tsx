import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { motion, MotionConfig } from 'motion/react';
import { ArrowLeft, Info } from 'lucide-react';
import clsx from 'clsx';
import './site.css';
import { Logo } from '../lib/Logo';
import { DOCUMENTOS, VERSAO, type DocId } from './legal/conteudo';
import { btn, eyebrow, wrap } from './components/ui';
import { TELEFONE } from './components/constantes';

/*
 * Página dos documentos legais (/privacidade, /termos, /cancelamento, /cookies).
 * Um componente só: o texto vem de legal/conteudo.tsx conforme a prop `doc`.
 * Sumário lateral fixo no desktop, com a seção atual destacada conforme a rolagem.
 */
const OUTROS: [DocId, string][] = [
    ['privacidade', 'Privacidade'],
    ['termos', 'Termos de Uso'],
    ['cancelamento', 'Cancelamento'],
    ['cookies', 'Cookies'],
];

export default function LegalPage({ doc }: { doc: DocId }) {
    const d = DOCUMENTOS[doc];
    const [atual, setAtual] = useState(d.secoes[0].id);

    useEffect(() => {
        document.title = `${d.titulo} · Prodente`;
        window.scrollTo({ top: 0 });
        setAtual(d.secoes[0].id);
    }, [d]);

    // Destaca no sumário a seção que está no topo da tela: a última cujo início já passou do cabeçalho.
    useEffect(() => {
        let quadro = 0;
        const calcular = () => {
            cancelAnimationFrame(quadro);
            quadro = requestAnimationFrame(() => {
                let atualId = d.secoes[0].id;
                for (const s of d.secoes) {
                    const el = document.getElementById(s.id);
                    if (el && el.getBoundingClientRect().top <= 140) atualId = s.id;
                }
                setAtual(atualId);
            });
        };
        calcular();
        window.addEventListener('scroll', calcular, { passive: true });
        return () => { window.removeEventListener('scroll', calcular); cancelAnimationFrame(quadro); };
    }, [d]);

    return (
        <MotionConfig reducedMotion="user">
            <header className="sticky top-0 z-50 border-b border-line/70 bg-glass backdrop-blur-xl">
                <div className={clsx(wrap, 'flex h-16 items-center gap-4')}>
                    <Link to="/" aria-label="Prodente, página inicial" className="rounded-xl"><Logo /></Link>
                    <Link to="/" className={clsx(btn.fantasma('sm'), 'ml-auto')}>
                        <ArrowLeft className="size-4" aria-hidden="true" /> Voltar ao site
                    </Link>
                </div>
            </header>

            <main className={clsx(wrap, 'pb-24 pt-10 md:pt-14')}>
                <motion.div key={doc} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
                    <p className={eyebrow}>Documentos · Prodente</p>
                    <h1 className="mt-3 text-[clamp(32px,4.6vw,56px)] font-semibold leading-[1.04] tracking-[-.035em]">{d.titulo}</h1>
                    <p className="mt-4 max-w-[46em] text-[17px] text-ink-2">{d.resumo}</p>
                    <p className="mt-3 font-mono text-[12.5px] text-muted">{VERSAO}</p>

                    <div className="mt-6 flex max-w-[46em] items-start gap-3 rounded-card bg-warn-soft px-4 py-3.5 text-sm" role="note">
                        <Info className="mt-0.5 size-[18px] shrink-0 text-warn" aria-hidden="true" />
                        <p>
                            <b>Texto modelo.</b> Este documento foi preparado como modelo e deve ser revisado pela clínica (de preferência com
                            apoio jurídico) antes da publicação definitiva.
                        </p>
                    </div>
                </motion.div>

                <div className="mt-10 grid gap-10 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-14">
                    <nav aria-label="Sumário" className="lg:sticky lg:top-24 lg:self-start">
                        <p className="mb-3 text-xs font-semibold uppercase tracking-[.08em] text-muted">Nesta página</p>
                        <ol className="grid gap-0.5 border-l border-line text-[13.5px]">
                            {d.secoes.map((s) => (
                                <li key={s.id}>
                                    <a
                                        href={`#${s.id}`}
                                        aria-current={atual === s.id ? 'location' : undefined}
                                        className={clsx(
                                            '-ml-px block border-l-2 py-1.5 pl-3.5 transition-colors',
                                            atual === s.id ? 'border-brand font-semibold text-ink' : 'border-transparent text-ink-2 hover:text-ink',
                                        )}
                                    >
                                        {s.titulo}
                                    </a>
                                </li>
                            ))}
                        </ol>
                        <p className="mb-3 mt-8 text-xs font-semibold uppercase tracking-[.08em] text-muted">Outros documentos</p>
                        <ul className="flex flex-wrap gap-2 lg:grid lg:gap-1">
                            {OUTROS.filter(([id]) => id !== doc).map(([id, rotulo]) => (
                                <li key={id}>
                                    <Link to={`/${id}`} className="text-[13.5px] text-brand-ink underline-offset-4 hover:underline">{rotulo}</Link>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <article className="max-w-[46em] text-[16px] leading-[1.7] text-ink-2 [&_b]:text-ink [&_p+p]:mt-3">
                        {d.secoes.map((s) => (
                            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-t`} className="scroll-mt-24 border-t border-line py-8 first:border-t-0 first:pt-0">
                                <h2 id={`${s.id}-t`} className="mb-3 text-[22px] font-semibold leading-tight tracking-[-.02em] text-ink">{s.titulo}</h2>
                                {s.corpo}
                            </section>
                        ))}
                        <p className="mt-6 border-t border-line pt-6 text-sm text-muted">
                            Dúvidas? Ligue para a clínica: <span className="font-mono">{TELEFONE}</span>.
                        </p>
                    </article>
                </div>
            </main>
        </MotionConfig>
    );
}
