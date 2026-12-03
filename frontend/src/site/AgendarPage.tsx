import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, Loader2, ShieldCheck } from 'lucide-react';
import clsx from 'clsx';
import './site.css';
import { Logo } from '../lib/Logo';
import { Turnstile, siteKeyTurnstile } from '../lib/Turnstile';
import { api, errosDeValidacao, mensagemErro } from '../lib/api';
import { soDigitos } from '../lib/format';
import { useCidades, useTipos } from './components/dados';
import { btn, wrap } from './components/ui';
import { PassoDados } from './agendar/PassoDados';
import { PassoTipo } from './agendar/PassoTipo';
import { Agenda } from './agendar/Agenda';
import { Resumo } from './agendar/Resumo';
import { Revisao } from './agendar/Revisao';
import { Sucesso } from './agendar/Sucesso';
import { DADOS_VAZIOS, normalizar, schemaDados, type CampoDados, type Confirmacao, type Dados } from './agendar/schema';

/*
 * Agendamento online (rota /agendar): 3 passos + revisão.
 *   1. Seus dados  2. Atendimento  3. Dia e horário  4. Confirmação
 *
 * Fluxo de dados:
 * - O formulário (react-hook-form) vive aqui no pai, então os valores não se perdem ao
 *   trocar de passo.
 * - zod valida no navegador para dar retorno rápido; o servidor valida de novo e é a
 *   fonte da verdade: os erros 422 dele são colocados nos campos certos (e voltamos ao passo).
 * - Proteção contra robôs: o widget Turnstile gera um token que vai junto no POST;
 *   o servidor confere esse token com a Cloudflare.
 * - Consentimento LGPD: caixa de seleção que começa DESMARCADA e é obrigatória.
 */

const PASSOS = ['Seus dados', 'Atendimento', 'Dia e horário', 'Confirmação'] as const;
type Passo = 1 | 2 | 3 | 4;

const CAMPOS_DADOS: CampoDados[] = ['nome', 'cpf', 'telefone', 'dataNasc', 'cep', 'rua', 'numero', 'bairro', 'uf', 'cidade'];

export default function AgendarPage() {
    const reduzir = useReducedMotion();
    const qc = useQueryClient();
    const [params] = useSearchParams();
    const tipos = useTipos();
    const cidades = useCidades();

    const form = useForm<Dados>({ resolver: zodResolver(schemaDados), defaultValues: DADOS_VAZIOS, mode: 'onTouched' });

    const [passo, setPasso] = useState<Passo>(1);
    const [direcao, setDirecao] = useState(1);
    const [tipoCod, setTipoCod] = useState<number | null>(() => {
        const n = Number(params.get('tipo'));
        return Number.isInteger(n) && n > 0 ? n : null;
    });
    const [data, setData] = useState<string | null>(null);
    const [hora, setHora] = useState<string | null>(null);
    const [consentiu, setConsentiu] = useState(false);
    const [token, setToken] = useState('');
    const [resetTurnstile, setResetTurnstile] = useState(0);
    const [erroGeral, setErroGeral] = useState('');
    const [erroConsent, setErroConsent] = useState('');
    const [avisoHora, setAvisoHora] = useState('');
    const [feito, setFeito] = useState<Confirmacao | null>(null);
    const titulo = useRef<HTMLHeadingElement>(null);
    const primeiraVez = useRef(true);

    const tipo = tipos.data?.find((t) => t.codigo === tipoCod) ?? null;
    const precisaToken = !!siteKeyTurnstile();

    // Tipo vindo da URL (?tipo=) que não existe/está inativo: ignora.
    useEffect(() => {
        if (tipos.data && tipoCod != null && !tipos.data.some((t) => t.codigo === tipoCod)) setTipoCod(null);
    }, [tipos.data, tipoCod]);

    useEffect(() => { document.title = 'Agendar consulta · Prodente'; }, []);

    // A cada troca de passo: volta ao topo e leva o foco ao título (leitor de tela anuncia o passo novo).
    useEffect(() => {
        if (primeiraVez.current) { primeiraVez.current = false; return; }
        window.scrollTo({ top: 0, behavior: reduzir ? 'auto' : 'smooth' });
        titulo.current?.focus({ preventScroll: true });
    }, [passo, feito, reduzir]);

    const irPara = (p: Passo) => { setDirecao(p > passo ? 1 : -1); setPasso(p); };

    /** Passo 1 → 2: valida com zod e confere se a cidade é da lista do IBGE para a UF. */
    const continuarDados = form.handleSubmit((v) => {
        const lista = cidades.data?.[v.uf];
        if (lista) {
            const certa = lista.find((c) => normalizar(c) === normalizar(v.cidade));
            if (!certa) {
                form.setError('cidade', { message: 'Escolha uma cidade da lista do estado selecionado.' }, { shouldFocus: true });
                return;
            }
            if (certa !== v.cidade) form.setValue('cidade', certa);
        }
        irPara(2);
    });

    const enviar = useMutation({
        mutationFn: async () => {
            const v = form.getValues();
            const corpo = {
                nome: v.nome.trim().replace(/\s+/g, ' '),
                cpf: soDigitos(v.cpf),
                telefone: soDigitos(v.telefone),
                dataNasc: v.dataNasc || null,
                endereco: {
                    rua: v.rua.trim() || null,
                    numero: v.numero.trim() || null,
                    bairro: v.bairro.trim(),
                    cidade: v.cidade.trim(),
                    uf: v.uf,
                    cep: soDigitos(v.cep) || null,
                },
                tipo: tipoCod,
                data,
                hora,
                consentimento: consentiu,
                turnstile: token,
            };
            return (await api.post<Confirmacao>('/publico/agendamentos', corpo)).data;
        },
        onSuccess: (r) => {
            setFeito(r);
            // O horário foi ocupado: a agenda em cache está desatualizada.
            qc.invalidateQueries({ queryKey: ['publico', 'calendario'] });
            qc.invalidateQueries({ queryKey: ['publico', 'horarios'] });
        },
        onError: (e) => {
            // Token do Turnstile vale uma vez só: pede outro para a próxima tentativa.
            setToken('');
            setResetTurnstile((n) => n + 1);
            const erros = errosDeValidacao(e);
            const chaves = Object.keys(erros);
            if (!chaves.length) { setErroGeral(mensagemErro(e)); return; }

            let voltar: Passo | null = null;
            for (const k of chaves) {
                const msg = erros[k][0];
                const campo = (k.startsWith('endereco.') ? k.slice(9) : k) as CampoDados;
                if (CAMPOS_DADOS.includes(campo)) { form.setError(campo, { message: msg }); voltar ??= 1; }
            }
            if (!voltar && erros.tipo) voltar = 2;
            if (!voltar && (erros.hora || erros.data)) {
                // Alguém pegou o horário antes: volta ao calendário com horários atualizados.
                setAvisoHora((erros.hora ?? erros.data)[0]);
                setHora(null);
                qc.invalidateQueries({ queryKey: ['publico', 'horarios'] });
                qc.invalidateQueries({ queryKey: ['publico', 'calendario'] });
                voltar = 3;
            }
            if (erros.consentimento) setErroConsent(erros.consentimento[0]);
            if (erros.turnstile) setErroGeral(erros.turnstile[0]);
            if (voltar) irPara(voltar);
        },
    });

    const confirmar = () => {
        setErroGeral('');
        if (!consentiu) { setErroConsent('É preciso aceitar a Política de Privacidade e os Termos de Uso para agendar.'); return; }
        setErroConsent('');
        enviar.mutate();
    };

    const novo = () => {
        form.reset(DADOS_VAZIOS);
        setFeito(null); setData(null); setHora(null); setConsentiu(false); setToken(''); setAvisoHora('');
        setPasso(1);
    };

    const nome = form.watch('nome');
    const cabecalhos: Record<Passo, [string, React.ReactNode]> = {
        1: ['Agende sua consulta', 'Comece pelos seus dados. Leva menos de um minuto.'],
        2: ['Qual atendimento?', 'A duração define quanto tempo fica reservado na agenda do Dr. Richard.'],
        3: ['Escolha o dia e o horário', <>Só aparecem horários em que cabem os <b className="font-mono">{tipo?.duracao ?? '…'} min</b> de {tipo?.nome.toLowerCase() ?? 'atendimento'}.</>],
        4: ['Confira e confirme', 'Revise os dados antes de reservar o horário.'],
    };

    return (
        <MotionConfig reducedMotion="user">
            {/* Cabeçalho fixo com o logo (volta ao site) e o indicador de passos. */}
            <header className="sticky top-0 z-40 border-b border-line bg-glass backdrop-blur-xl">
                <div className={clsx(wrap, 'flex h-16 items-center gap-4')}>
                    <Link to="/" aria-label="Voltar ao site da Prodente" className="shrink-0 rounded-xl">
                        <Logo subtitulo={false} />
                    </Link>
                    {!feito && (
                        <ol className="ml-auto flex items-center gap-1 sm:gap-1.5" aria-label="Passos do agendamento">
                            {PASSOS.map((p, k) => {
                                const n = (k + 1) as Passo;
                                const on = passo === n;
                                const ok = passo > n;
                                return (
                                    <li key={p} className="flex items-center gap-1 sm:gap-1.5">
                                        {k > 0 && <span className="hidden h-px w-3.5 bg-line md:block" aria-hidden="true" />}
                                        <button
                                            type="button"
                                            disabled={!ok}
                                            onClick={() => irPara(n)}
                                            aria-current={on ? 'step' : undefined}
                                            aria-label={`Passo ${n}: ${p}${ok ? ' (concluído, voltar)' : ''}`}
                                            className={clsx(
                                                'flex items-center gap-2 rounded-full px-1.5 py-1.5 text-[13px] transition-colors sm:px-2.5',
                                                on ? 'bg-surface text-ink shadow-soft' : 'text-muted',
                                                ok && 'hover:text-ink',
                                            )}
                                        >
                                            <b
                                                className={clsx(
                                                    'grid size-[22px] place-items-center rounded-full font-mono text-[11.5px] font-medium transition-colors',
                                                    on ? 'bg-btn text-on-btn' : ok ? 'bg-brand-soft text-brand-ink' : 'shadow-[inset_0_0_0_1px_var(--c-line)]',
                                                )}
                                            >
                                                {ok ? <Check className="size-3" aria-hidden="true" /> : n}
                                            </b>
                                            <span className={clsx(on ? 'max-[520px]:hidden' : 'hidden lg:inline')}>{p}</span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                </div>
            </header>

            <main className={clsx(wrap, 'pb-36 pt-8 md:pt-10')}>
                {feito ? (
                    <Sucesso conf={feito} nome={nome} telefone={form.getValues('telefone')} onNovo={novo} />
                ) : (
                    <div className={clsx('grid items-start gap-7', passo !== 3 && 'lg:grid-cols-[minmax(0,1fr)_320px]')}>
                        {/* Resumo: à direita no desktop; no celular vai para cima, compacto (e some no passo 1). */}
                        <div className={clsx(passo === 3 ? 'order-first' : 'lg:order-last', passo === 1 && 'max-lg:hidden')}>
                            <Resumo nome={nome} tipo={tipo} data={passo >= 3 ? data : null} hora={passo >= 3 ? hora : null} compacto={passo === 3} />
                        </div>

                        <div className="min-w-0">
                            <h1 ref={titulo} tabIndex={-1} className="text-[clamp(28px,3.6vw,42px)] font-semibold tracking-[-.035em] outline-none">
                                {cabecalhos[passo][0]}
                            </h1>
                            <p className="mb-7 mt-2 text-base text-ink-2">{cabecalhos[passo][1]}</p>

                            <AnimatePresence mode="wait" initial={false} custom={direcao}>
                                <motion.div
                                    key={passo}
                                    custom={direcao}
                                    initial={{ opacity: 0, x: 24 * direcao }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -24 * direcao }}
                                    transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
                                >
                                    {passo === 1 && (
                                        <form onSubmit={continuarDados} noValidate>
                                            <PassoDados form={form} />
                                            <div className="mt-7 flex flex-wrap justify-end gap-3">
                                                <button type="submit" className={btn.primario()}>
                                                    Continuar <ArrowRight className="size-[18px]" aria-hidden="true" />
                                                </button>
                                            </div>
                                        </form>
                                    )}

                                    {passo === 2 && (
                                        <>
                                            {tipos.isLoading && <p className="text-muted">Carregando tipos de atendimento…</p>}
                                            {tipos.isError && <p className="text-danger">{mensagemErro(tipos.error)}</p>}
                                            {tipos.data && (
                                                <PassoTipo
                                                    tipos={tipos.data}
                                                    valor={tipoCod}
                                                    onChange={(c) => { if (c !== tipoCod) { setTipoCod(c); setData(null); setHora(null); } }}
                                                />
                                            )}
                                            <Acoes voltar={() => irPara(1)}>
                                                <button type="button" className={btn.primario()} disabled={!tipo} onClick={() => irPara(3)}>
                                                    Escolher dia <ArrowRight className="size-[18px]" aria-hidden="true" />
                                                </button>
                                            </Acoes>
                                        </>
                                    )}

                                    {passo === 3 && tipo && (
                                        <>
                                            <Agenda
                                                tipo={tipo}
                                                data={data}
                                                hora={hora}
                                                aviso={avisoHora}
                                                onEscolher={(d, h) => { setData(d); setHora(h); if (h) setAvisoHora(''); }}
                                            />
                                            <Acoes voltar={() => irPara(2)}>
                                                <button type="button" className={btn.primario()} disabled={!data || !hora} onClick={() => irPara(4)}>
                                                    Revisar agendamento <ArrowRight className="size-[18px]" aria-hidden="true" />
                                                </button>
                                            </Acoes>
                                        </>
                                    )}

                                    {passo === 4 && tipo && data && hora && (
                                        <>
                                            <Revisao dados={form.getValues()} tipo={tipo} data={data} hora={hora} />

                                            <div className="mt-6 grid gap-4">
                                                <div>
                                                    <label className={clsx('flex cursor-pointer items-start gap-3 rounded-card p-4 text-[14.5px]', erroConsent ? 'bg-danger-soft' : 'bg-surface shadow-[inset_0_0_0_1px_var(--c-line)]')}>
                                                        <input
                                                            type="checkbox"
                                                            checked={consentiu}
                                                            onChange={(e) => { setConsentiu(e.target.checked); if (e.target.checked) setErroConsent(''); }}
                                                            aria-invalid={erroConsent ? true : undefined}
                                                            aria-describedby={erroConsent ? 'erro-consent' : undefined}
                                                            className="mt-0.5 size-[18px] shrink-0 accent-[var(--c-btn)]"
                                                        />
                                                        <span>
                                                            Li e aceito a{' '}
                                                            <a href="/privacidade" target="_blank" rel="noopener" className="font-[550] text-brand-ink underline underline-offset-[3px]">Política de Privacidade</a>{' '}
                                                            e os{' '}
                                                            <a href="/termos" target="_blank" rel="noopener" className="font-[550] text-brand-ink underline underline-offset-[3px]">Termos de Uso</a>.
                                                            <span className="mt-1 block text-[12.5px] text-muted">
                                                                Seus dados serão usados para agendar e realizar o atendimento, conforme a LGPD.
                                                            </span>
                                                        </span>
                                                    </label>
                                                    {erroConsent && <p id="erro-consent" className="mt-1.5 text-[12.5px] text-danger">{erroConsent}</p>}
                                                </div>

                                                <Turnstile onToken={setToken} resetKey={resetTurnstile} />

                                                {erroGeral && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{erroGeral}</p>}
                                            </div>

                                            <Acoes voltar={() => irPara(3)} rotuloVoltar="Alterar horário">
                                                <div className="flex flex-col items-end gap-1.5">
                                                    <button
                                                        type="button"
                                                        className={btn.primario()}
                                                        onClick={confirmar}
                                                        disabled={enviar.isPending || (precisaToken && !token)}
                                                        aria-busy={enviar.isPending}
                                                    >
                                                        {enviar.isPending ? (
                                                            <><Loader2 className="size-[18px] animate-spin" aria-hidden="true" /> Agendando…</>
                                                        ) : (
                                                            <>Confirmar agendamento <Check className="size-[18px]" aria-hidden="true" /></>
                                                        )}
                                                    </button>
                                                    {precisaToken && !token && (
                                                        <span className="inline-flex items-center gap-1.5 text-xs text-muted" role="status">
                                                            <ShieldCheck className="size-3.5" aria-hidden="true" /> Verificando que você não é um robô…
                                                        </span>
                                                    )}
                                                </div>
                                            </Acoes>
                                        </>
                                    )}
                                </motion.div>
                            </AnimatePresence>
                        </div>
                    </div>
                )}
            </main>
        </MotionConfig>
    );
}

/** Barra de botões do rodapé de cada passo (Voltar à esquerda, avançar à direita). */
function Acoes({ voltar, rotuloVoltar = 'Voltar', children }: { voltar: () => void; rotuloVoltar?: string; children: React.ReactNode }) {
    return (
        <div className="mt-7 flex flex-wrap items-start justify-between gap-3">
            <button type="button" className={btn.fantasma()} onClick={voltar}>
                <ArrowLeft className="size-[18px]" aria-hidden="true" /> {rotuloVoltar}
            </button>
            {children}
        </div>
    );
}
