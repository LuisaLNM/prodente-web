import axios, { AxiosError } from 'axios';

/**
 * Cliente AJAX único do site.
 *
 * - baseURL '/api': mesmo domínio do site (o cookie de sessão funciona).
 * - withCredentials: envia o cookie de sessão (HttpOnly) junto.
 * - withXSRFToken: lê o cookie XSRF-TOKEN e manda no cabeçalho X-XSRF-TOKEN.
 *   O Laravel compara os dois: um site malicioso não consegue ler esse cookie,
 *   então não consegue forjar requisições em nome do usuário (proteção CSRF).
 * - Nenhuma chave secreta existe aqui: tudo que está no JavaScript é público.
 */
export const api = axios.create({
    baseURL: '/api',
    withCredentials: true,
    withXSRFToken: true,
    headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
});

/** Pede um cookie CSRF novo (antes do login, por garantia). */
export const csrf = () => axios.get('/sanctum/csrf-cookie', { withCredentials: true });

/** Resposta paginada do Laravel: { data, meta: { current_page, last_page, total } } */
export type Paginado<T> = {
    data: T[];
    meta: { current_page: number; last_page: number; total: number; per_page: number };
};

/** Erros de validação do Laravel (422): { message, errors: { campo: ['msg'] } } */
export type ErrosCampo = Record<string, string[]>;

export function errosDeValidacao(e: unknown): ErrosCampo {
    if (e instanceof AxiosError && e.response?.status === 422) {
        return (e.response.data?.errors as ErrosCampo) ?? {};
    }
    return {};
}

/** Mensagem amigável para qualquer erro da API. */
export function mensagemErro(e: unknown): string {
    if (e instanceof AxiosError) {
        const s = e.response?.status;
        if (s === 429) return 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.';
        if (s === 419) return 'Sua sessão expirou. Recarregue a página.';
        if (s === 401) return 'Faça login para continuar.';
        if (s === 403) return 'Você não tem permissão para esta ação.';
        const m = e.response?.data?.message;
        if (typeof m === 'string' && m) return m;
        if (!e.response) return 'Sem conexão com o servidor.';
    }
    return 'Algo deu errado. Tente novamente.';
}
