import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { motion } from 'motion/react';
import { dataLonga, mascaraTelefone } from '../../lib/format';
import { TELEFONE, TELEFONE_HREF } from '../components/constantes';
import { btn } from '../components/ui';
import { paraHm, paraMin, type Confirmacao } from './schema';

/*
 * Tela de sucesso (resposta 201 do servidor).
 * O "check" é desenhado com pathLength (o traço do SVG cresce de 0 a 100%).
 * O título recebe o foco para o leitor de tela anunciar que deu certo.
 */
export function Sucesso({ conf, nome, telefone, onNovo }: { conf: Confirmacao; nome: string; telefone: string; onNovo: () => void }) {
    const titulo = useRef<HTMLHeadingElement>(null);
    useEffect(() => { titulo.current?.focus(); }, []);
    const data = conf.dataHora.slice(0, 10);
    const hora = conf.dataHora.slice(11, 16);
    const primeiroNome = nome.trim().split(/\s+/)[0];

    return (
        <div className="flex flex-col items-center gap-3.5 px-2 py-12 text-center">
            <motion.div
                className="grid size-[84px] place-items-center rounded-full bg-btn text-on-btn shadow-float"
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 220, damping: 14 }}
                aria-hidden="true"
            >
                <svg viewBox="0 0 24 24" className="size-10" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                    <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.55, delay: 0.3, ease: [0.2, 0.8, 0.2, 1] }} />
                </svg>
            </motion.div>
            <h1 ref={titulo} tabIndex={-1} className="text-[clamp(28px,4vw,44px)] font-semibold tracking-[-.035em] outline-none">
                Consulta agendada
            </h1>
            <p className="max-w-[32em] text-ink-2">
                {primeiroNome}, seu horário está reservado. A clínica pode confirmar pelo telefone{' '}
                <span className="font-mono">{mascaraTelefone(telefone)}</span>.
            </p>

            <motion.dl
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.5 }}
                className="mt-3 grid gap-x-8 gap-y-3 rounded-card bg-surface px-6 py-4 text-left shadow-[inset_0_0_0_1px_var(--c-line)] sm:grid-cols-2"
            >
                <div><dt className="text-xs text-muted">Protocolo</dt><dd className="font-mono text-lg font-semibold">{conf.protocolo}</dd></div>
                <div><dt className="text-xs text-muted">Atendimento</dt><dd className="font-semibold">{conf.tipo} · {conf.duracao} min</dd></div>
                <div><dt className="text-xs text-muted">Data</dt><dd className="font-semibold first-letter:uppercase">{dataLonga(data)}</dd></div>
                <div><dt className="text-xs text-muted">Horário</dt><dd className="font-mono font-semibold">{hora} – {paraHm(paraMin(hora) + conf.duracao)}</dd></div>
            </motion.dl>

            <p className="mt-2 max-w-[34em] text-[13.5px] text-muted">
                Para cancelar ou remarcar, ligue para <a href={TELEFONE_HREF} className="font-mono text-ink-2 underline underline-offset-2">{TELEFONE}</a> com
                24 h de antecedência. Veja a{' '}
                <Link to="/cancelamento" className="font-[550] text-brand-ink underline underline-offset-[3px]">Política de Cancelamento e Remarcação</Link>.
            </p>
            <div className="mt-2 flex flex-wrap justify-center gap-2.5">
                <Link to="/" className={btn.fantasma()}>Voltar ao site</Link>
                <button type="button" className={btn.primario()} onClick={onNovo}>Fazer outro agendamento</button>
            </div>
        </div>
    );
}
