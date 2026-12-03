// Formatos do JSON que a API devolve (ver app/Http/Resources).

export type Status = 'Agendado' | 'Concluido' | 'Faltou' | 'Cancelado';
export type Metodo = 'Pix' | 'Crédito' | 'Débito' | 'Dinheiro' | 'Convênio';
export const STATUS: Status[] = ['Agendado', 'Concluido', 'Faltou', 'Cancelado'];
export const STATUS_ROTULO: Record<Status, string> = { Agendado: 'Agendado', Concluido: 'Concluído', Faltou: 'Faltou', Cancelado: 'Cancelado' };
export const METODOS: Metodo[] = ['Pix', 'Crédito', 'Débito', 'Dinheiro', 'Convênio'];

export type Tipo = {
    codigo: number;
    nome: string;
    duracao: number; // minutos
    descricao: string | null;
    valor: number | null;
    ativo: boolean;
};

export type Endereco = { rua: string | null; numero: string | null; bairro: string; cidade: string; uf: string; cep: string | null };

export type PacienteResumo = {
    id: string; // Uuid
    nome: string;
    cpfMascarado: string;
    telefone: string | null;
    dataNasc: string | null; // YYYY-MM-DD
    cidade: string | null;
    uf: string | null;
    temAlerta: boolean;
    totalAtendimentos?: number;
    ultimoAtendimento?: string; // YYYY-MM-DD HH:mm
    criadoEm: string | null;
};

export type Paciente = PacienteResumo & {
    cpf: string;
    infAdicionais: string | null;
    endereco: Endereco | null;
    atendimentos: Atendimento[];
};

export type Atendimento = {
    id: number;
    dataHora: string; // YYYY-MM-DDTHH:mm
    fim: string | null;
    tipo?: { codigo: number; nome: string; duracao: number };
    paciente?: { id: string; nome: string; telefone: string | null };
    status: Status;
    valor: number | null;
    metodoPagamento: Metodo | null;
    pagamentoPendente: boolean;
    observacoes: string | null;
    origem: 'Site' | 'Clinica';
    registradoPor?: string;
    google: boolean;
};

export type Usuario = {
    id: number;
    nome: string;
    login: string;
    email: string | null;
    perfil: 'Admin' | 'Recepcao';
    ativo: boolean;
    ultimoLogin: string | null;
    googleConectado: boolean | null;
};

export type UsuarioLogado = Usuario & { admin: boolean };

/** Dia do calendário público: GET /api/publico/calendario */
export type DiaCalendario =
    | { estado: 'fechado' | 'indisponivel' }
    | { estado: 'livre' | 'poucos' | 'lotado'; livres: number; ocupacao: number };
