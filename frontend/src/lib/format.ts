// Máscaras e formatação (pt-BR). Só visual: o servidor valida de novo.

export const soDigitos = (s: string | null | undefined) => String(s ?? '').replace(/\D/g, '');

export function mascaraCpf(s: string) {
    const d = soDigitos(s).slice(0, 11);
    return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

export function mascaraTelefone(s: string) {
    const d = soDigitos(s).slice(0, 11);
    if (d.length <= 10) return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
    return d.replace(/(\d{2})(\d)(\d{4})(\d)/, '($1) $2 $3-$4');
}

export const mascaraCep = (s: string) => soDigitos(s).slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2');

/** Mesmo cálculo do servidor (App\Support\Cpf). */
export function cpfValido(s: string) {
    const d = soDigitos(s);
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    const calc = (n: number) => {
        let soma = 0;
        for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
        return ((soma * 10) % 11) % 10;
    };
    return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const brl = (v: number | null | undefined) => (v == null ? '—' : BRL.format(v));

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const MESES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const DIAS3 = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const pad = (n: number) => String(n).padStart(2, '0');
/** Date -> 'YYYY-MM-DD' no fuso local (não use toISOString, que converte para UTC). */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = (s: string) => {
    const [y, m, d] = s.slice(0, 10).split('-').map(Number);
    return new Date(y, m - 1, d);
};
export const hora = (dataHora: string) => dataHora.slice(11, 16);
export const dataBR = (s: string | null | undefined) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '—');
export const dataLonga = (s: string) => {
    const d = parseYmd(s);
    return `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
};
export const dataCurta = (s: string) => {
    const d = parseYmd(s);
    return `${DIAS3[d.getDay()]}, ${d.getDate()} ${MESES3[d.getMonth()]}`;
};
export const addDias = (d: Date, n: number) => {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
};
export const idade = (nasc: string | null) => {
    if (!nasc) return null;
    const n = parseYmd(nasc), h = new Date();
    let a = h.getFullYear() - n.getFullYear();
    if (h < new Date(h.getFullYear(), n.getMonth(), n.getDate())) a--;
    return a;
};
export const iniciais = (nome: string) =>
    nome.split(' ').filter((p) => p.length > 2).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
