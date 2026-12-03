import { useState } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Check, Copy, MapPin, Phone } from 'lucide-react';
import clsx from 'clsx';
import { Simbolo } from '../../lib/Logo';
import { IcDente } from './Icones';
import { Magnetico, Reveal } from './Movimento';
import { CEP_CLINICA, CIDADE, DENTISTA, EXPEDIENTE, MAPS_URL, TELEFONE, TELEFONE_HREF } from './constantes';
import { btn, eyebrow, wrap } from './ui';

/*
 * "A clínica": tabela de horários (o dia de hoje em destaque), contato com botão de copiar
 * o telefone (com retorno visual "Copiado") e link para o mapa, e a faixa de chamada final.
 * Links externos abrem em nova aba com rel="noopener noreferrer": a página aberta não
 * consegue controlar a nossa (window.opener) nem recebe de onde o visitante veio.
 */

function BotaoCopiar({ valor, rotulo }: { valor: string; rotulo: string }) {
    const [copiado, setCopiado] = useState(false);
    const copiar = async () => {
        try {
            await navigator.clipboard.writeText(valor);
            setCopiado(true);
            setTimeout(() => setCopiado(false), 1800);
        } catch {
            /* sem permissão de área de transferência: não faz nada */
        }
    };
    return (
        <>
            <button type="button" className={btn.icone} onClick={copiar} aria-label={rotulo}>
                <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                        key={copiado ? 'ok' : 'copiar'}
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.5, opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        className={copiado ? 'text-brand-ink' : undefined}
                    >
                        {copiado ? <Check className="size-[18px]" aria-hidden="true" /> : <Copy className="size-[18px]" aria-hidden="true" />}
                    </motion.span>
                </AnimatePresence>
            </button>
            {/* Anúncio para leitor de tela */}
            <span className="sr-only" role="status" aria-live="polite">{copiado ? 'Telefone copiado' : ''}</span>
        </>
    );
}

function LinhaContato({ icone, rotulo, children, acao }: { icone: React.ReactNode; rotulo: string; children: React.ReactNode; acao?: React.ReactNode }) {
    return (
        <div className="flex items-center gap-3 border-b border-line py-3.5 last:border-b-0">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink" aria-hidden="true">{icone}</span>
            <div className="min-w-0 flex-1">
                <small className="block text-[12.5px] text-muted">{rotulo}</small>
                {children}
            </div>
            {acao}
        </div>
    );
}

export function Clinica() {
    const hoje = new Date().getDay();
    return (
        <section id="clinica" aria-labelledby="clinica-titulo" className="scroll-mt-20 pb-16 pt-6 outline-none md:pb-24">
            <div className={wrap}>
                <Reveal className="mb-9">
                    <p className={eyebrow}>A clínica</p>
                    <h2 id="clinica-titulo" className="mt-3 text-[clamp(32px,4.4vw,54px)] font-semibold leading-[1.05] tracking-[-.035em]">
                        Prodente em Januária.
                    </h2>
                </Reveal>
                <div className="grid gap-3.5 md:grid-cols-[1.2fr_.8fr]">
                    <Reveal className="min-w-0 rounded-panel bg-surface p-7 shadow-[inset_0_0_0_1px_var(--c-line)]">
                        <h3 className="text-xl font-semibold">Horário de atendimento</h3>
                        <table className="mt-2 w-full border-collapse">
                            <caption className="sr-only">Horário de atendimento por dia da semana</caption>
                            <tbody>
                                {EXPEDIENTE.map((d) => {
                                    const eHoje = d.dia === hoje;
                                    return (
                                        <tr key={d.dia} className={clsx('border-b border-line last:border-b-0', eHoje && 'font-semibold text-brand-ink')} aria-current={eHoje ? 'date' : undefined}>
                                            <th scope="row" className="py-3 text-left text-[15px] font-[inherit]">
                                                {d.nome}
                                                {eHoje && (
                                                    <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider">hoje</span>
                                                )}
                                            </th>
                                            <td className="py-3 text-right font-mono text-sm">{d.blocos.length ? d.blocos.join('  ·  ') : 'Fechado'}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </Reveal>
                    <Reveal delay={0.1} className="min-w-0 rounded-panel bg-surface p-7 shadow-[inset_0_0_0_1px_var(--c-line)]">
                        <h3 className="mb-1.5 text-xl font-semibold">Contato</h3>
                        <LinhaContato icone={<Phone className="size-[18px]" />} rotulo="Telefone" acao={<BotaoCopiar valor={TELEFONE} rotulo="Copiar telefone" />}>
                            <a href={TELEFONE_HREF} className="font-mono font-semibold hover:text-brand-ink">{TELEFONE}</a>
                        </LinhaContato>
                        <LinhaContato
                            icone={<MapPin className="size-[18px]" />}
                            rotulo="Endereço"
                            acao={
                                <a href={MAPS_URL} target="_blank" rel="noopener noreferrer" className={btn.icone} aria-label="Abrir endereço no Google Maps (nova aba)">
                                    <ArrowUpRight className="size-[18px]" aria-hidden="true" />
                                </a>
                            }
                        >
                            <b className="font-semibold">{CIDADE}</b>
                            <small className="block text-[12.5px] text-muted">CEP {CEP_CLINICA}</small>
                        </LinhaContato>
                        <LinhaContato icone={<IcDente className="size-[18px]" />} rotulo="Responsável técnico">
                            <b className="font-semibold">{DENTISTA}</b>
                            <small className="block text-[12.5px] text-muted">Cirurgião-dentista</small>
                        </LinhaContato>
                    </Reveal>
                </div>

                <Reveal className="relative mt-3.5 flex flex-wrap items-center justify-between gap-6 overflow-hidden rounded-panel bg-btn p-8 text-on-btn md:p-10">
                    <Simbolo className="pointer-events-none absolute -right-16 -top-16 size-[260px] opacity-[.12]" />
                    <h3 className="max-w-[18ch] text-[clamp(24px,3vw,34px)] font-semibold leading-tight tracking-[-.03em]">
                        Escolha o dia no calendário e garanta seu horário.
                    </h3>
                    <Magnetico>
                        <Link to="/agendar" className="group inline-flex h-[50px] items-center gap-2 rounded-full bg-on-btn px-[26px] font-[550] text-btn transition active:scale-[.97]">
                            Agendar agora <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-1" aria-hidden="true" />
                        </Link>
                    </Magnetico>
                </Reveal>
            </div>
        </section>
    );
}
