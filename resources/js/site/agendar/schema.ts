import { z } from 'zod';
import { cpfValido, soDigitos, ymd } from '../../lib/format';

/*
 * Validação do passo "Seus dados" no navegador (zod + react-hook-form).
 * Serve só para dar retorno rápido ao paciente: o SERVIDOR valida tudo de novo
 * e é ele quem manda (um visitante mal-intencionado pode pular o JavaScript).
 * As regras espelham app/Http/Requests/AgendamentoPublicoRequest.php.
 */
export const schemaDados = z.object({
    nome: z
        .string()
        .trim()
        .min(3, 'Informe nome e sobrenome.')
        .max(100, 'Nome muito longo.')
        .regex(/^[\p{L}\s'.-]+$/u, 'O nome deve conter apenas letras.')
        .refine((v) => v.split(/\s+/).filter(Boolean).length >= 2, 'Informe nome e sobrenome.'),
    cpf: z.string().refine(cpfValido, 'CPF inválido. Confira os 11 dígitos.'),
    telefone: z.string().refine((v) => [10, 11].includes(soDigitos(v).length), 'Informe um telefone com DDD.'),
    dataNasc: z
        .string()
        .refine((v) => !v || (v > '1900-01-01' && v <= ymd(new Date())), 'Data de nascimento inválida.'),
    cep: z.string().refine((v) => [0, 8].includes(soDigitos(v).length), 'CEP incompleto: use os 8 dígitos ou deixe em branco.'),
    rua: z.string().trim().max(120, 'Máximo de 120 caracteres.'),
    numero: z.string().trim().max(10, 'Máximo de 10 caracteres.'),
    bairro: z.string().trim().min(1, 'Informe o bairro.').max(60, 'Máximo de 60 caracteres.'),
    uf: z.string().length(2, 'Escolha o estado.'),
    cidade: z.string().trim().min(1, 'Escolha a cidade.').max(80),
});

export type Dados = z.infer<typeof schemaDados>;
export type CampoDados = keyof Dados;

export const DADOS_VAZIOS: Dados = {
    nome: '', cpf: '', telefone: '', dataNasc: '', cep: '', rua: '', numero: '', bairro: '', uf: 'MG', cidade: 'Januária',
};

/** Resposta 201 de POST /publico/agendamentos. */
export type Confirmacao = { protocolo: string; dataHora: string; tipo: string; duracao: number };

/** "Avaliação" e "avaliacao" e "AVALIAÇÃO" ficam iguais (para buscar cidades sem acento). */
export const normalizar = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

/** Minutos desde 00:00 <-> "HH:mm" */
export const paraMin = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
export const paraHm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
