import { AxiosError } from 'axios';
import { ArrowLeft, Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { errosDeValidacao } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Logo } from '../lib/Logo';
import { Turnstile } from '../lib/Turnstile';
import { inputCls } from './ui/Form';
import { msgErro } from './util';

/**
 * Tela de login da equipe (LOGIN).
 * - AJAX: POST /api/login { login, senha, turnstile } (via entrar() de lib/auth).
 * - O servidor responde sempre com uma mensagem genérica ("usuário ou senha inválidos"),
 *   para não revelar se o usuário existe. Depois de 5 erros a conta é bloqueada por 15 min.
 * - Turnstile = proteção contra robôs (o servidor confere o token com a Cloudflare).
 */
export default function LoginPage() {
    const { usuario, carregando, entrar } = useAuth();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const [login, setLogin] = useState('');
    const [senha, setSenha] = useState('');
    const [ver, setVer] = useState(false);
    const [token, setToken] = useState('');
    const [resetTs, setResetTs] = useState(0);
    const [erro, setErro] = useState<string | null>(null);
    const [enviando, setEnviando] = useState(false);
    const reduz = useReducedMotion();

    // Só aceita voltar para dentro do painel (evita "open redirect" para outro site).
    const voltar = params.get('voltar');
    const destino = voltar && voltar.startsWith('/painel') && !voltar.startsWith('/painel/login') ? voltar : '/painel';

    useEffect(() => {
        document.title = 'Entrar · Painel Prodente';
    }, []);

    if (!carregando && usuario) return <Navigate to={destino} replace />;

    const enviar = async (e: FormEvent) => {
        e.preventDefault();
        setErro(null);
        if (!login.trim() || !senha) {
            setErro('Informe usuário e senha.');
            return;
        }
        setEnviando(true);
        try {
            await entrar(login.trim(), senha, token || undefined);
            navigate(destino, { replace: true });
        } catch (er) {
            const v = errosDeValidacao(er);
            setErro(v.login?.[0] ?? v.senha?.[0] ?? v.turnstile?.[0] ?? msgErro(er));
            if (er instanceof AxiosError && er.response?.status !== 429) setSenha('');
            // O token do Turnstile vale uma vez só: pede outro.
            setToken('');
            setResetTs((n) => n + 1);
        } finally {
            setEnviando(false);
        }
    };

    return (
        <main
            className="relative isolate grid min-h-dvh place-items-center overflow-hidden px-4 py-6"
            style={{
                background:
                    'radial-gradient(60% 60% at 75% 20%, var(--c-hero-b), transparent 70%), radial-gradient(50% 50% at 15% 90%, color-mix(in srgb, var(--c-brand) 30%, transparent), transparent 70%), var(--c-hero-a)',
            }}
        >
            <motion.form
                onSubmit={enviar}
                noValidate
                initial={reduz ? false : { opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
                className="flex w-full max-w-[420px] flex-col gap-[18px] rounded-panel bg-glass p-7 shadow-float backdrop-blur-2xl backdrop-saturate-150 sm:p-9"
                aria-labelledby="login-titulo"
            >
                <Link to="/" className="self-start rounded-xl" aria-label="Prodente — voltar ao site">
                    <Logo />
                </Link>
                <div>
                    <h1 id="login-titulo" className="text-[26px] font-semibold tracking-[-0.03em]">
                        Acesso da equipe
                    </h1>
                    <p className="mt-1.5 text-[14.5px] text-muted">Entre com seu usuário para ver agenda, pacientes e atendimentos.</p>
                </div>

                <div className="flex flex-col gap-1.5">
                    <label htmlFor="lg-login" className="text-[13px] font-medium text-ink-2">
                        Usuário
                    </label>
                    <input
                        id="lg-login"
                        className={inputCls + ' h-12'}
                        value={login}
                        onChange={(e) => setLogin(e.target.value)}
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        autoFocus
                        aria-invalid={!!erro || undefined}
                        aria-describedby={erro ? 'lg-erro' : undefined}
                    />
                </div>
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="lg-senha" className="text-[13px] font-medium text-ink-2">
                        Senha
                    </label>
                    <div className="relative">
                        <input
                            id="lg-senha"
                            className={inputCls + ' h-12 pr-12'}
                            type={ver ? 'text' : 'password'}
                            value={senha}
                            onChange={(e) => setSenha(e.target.value)}
                            autoComplete="current-password"
                            aria-invalid={!!erro || undefined}
                            aria-describedby={erro ? 'lg-erro' : undefined}
                        />
                        <button
                            type="button"
                            onClick={() => setVer(!ver)}
                            className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
                            aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'}
                            aria-pressed={ver}
                        >
                            {ver ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                        </button>
                    </div>
                </div>

                <Turnstile onToken={setToken} resetKey={resetTs} />

                {erro && (
                    <motion.p
                        id="lg-erro"
                        role="alert"
                        initial={reduz ? false : { opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger"
                    >
                        {erro}
                    </motion.p>
                )}

                <button
                    type="submit"
                    disabled={enviando}
                    className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-btn text-[15px] font-medium text-on-btn shadow-soft transition hover:brightness-110 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {enviando ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <LogIn className="size-5" aria-hidden="true" />}
                    {enviando ? 'Entrando…' : 'Entrar'}
                </button>

                <Link to="/" className="inline-flex items-center justify-center gap-1.5 text-[13px] text-muted hover:text-ink">
                    <ArrowLeft className="size-3.5" aria-hidden="true" /> Voltar ao site
                </Link>
            </motion.form>
        </main>
    );
}
