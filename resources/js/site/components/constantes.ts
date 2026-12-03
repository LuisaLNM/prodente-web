// Dados fixos da clínica usados em várias telas do site (um lugar só para mudar).

export const TELEFONE = '(38) 3621-4822';
export const TELEFONE_HREF = 'tel:+553836214822';
export const CIDADE = 'Januária – MG';
export const CEP_CLINICA = '39480-000';
export const DENTISTA = 'Dr. Richard Normanha Medina';
export const MAPS_URL = 'https://www.google.com/maps/search/?api=1&query=Prodente+Janu%C3%A1ria+MG';

/** Expediente por dia da semana (0 = domingo). Igual às regras do servidor (Agenda::EXPEDIENTE). */
export const EXPEDIENTE: { dia: number; nome: string; blocos: string[] }[] = [
    { dia: 1, nome: 'Segunda-feira', blocos: ['08:00–12:00', '13:30–18:00'] },
    { dia: 2, nome: 'Terça-feira', blocos: ['08:00–12:00', '13:30–18:00'] },
    { dia: 3, nome: 'Quarta-feira', blocos: ['08:00–12:00', '13:30–18:00'] },
    { dia: 4, nome: 'Quinta-feira', blocos: ['08:00–12:00', '13:30–18:00'] },
    { dia: 5, nome: 'Sexta-feira', blocos: ['08:00–12:00', '13:30–18:00'] },
    { dia: 6, nome: 'Sábado', blocos: ['08:00–12:00'] },
    { dia: 0, nome: 'Domingo', blocos: [] },
];

/** Estados do Brasil (sigla + nome), para o select de UF. */
export const UFS: [string, string][] = [
    ['AC', 'Acre'], ['AL', 'Alagoas'], ['AP', 'Amapá'], ['AM', 'Amazonas'], ['BA', 'Bahia'], ['CE', 'Ceará'],
    ['DF', 'Distrito Federal'], ['ES', 'Espírito Santo'], ['GO', 'Goiás'], ['MA', 'Maranhão'], ['MT', 'Mato Grosso'],
    ['MS', 'Mato Grosso do Sul'], ['MG', 'Minas Gerais'], ['PA', 'Pará'], ['PB', 'Paraíba'], ['PR', 'Paraná'],
    ['PE', 'Pernambuco'], ['PI', 'Piauí'], ['RJ', 'Rio de Janeiro'], ['RN', 'Rio Grande do Norte'],
    ['RS', 'Rio Grande do Sul'], ['RO', 'Rondônia'], ['RR', 'Roraima'], ['SC', 'Santa Catarina'], ['SP', 'São Paulo'],
    ['SE', 'Sergipe'], ['TO', 'Tocantins'],
];

/** Slides do carrossel: imagem, título, texto e o tipo de atendimento que o botão pré-seleciona. */
export const SLIDES = [
    { img: 'sorriso.jpg', titulo: 'Estética do sorriso', texto: 'Clareamento e restaurações que respeitam a cor natural dos seus dentes.', tipo: 6, alt: 'Close de um sorriso com dentes claros e alinhados' },
    { img: 'consultorio.jpg', titulo: 'Consultório preparado', texto: 'Equipamentos revisados e material esterilizado em cada atendimento.', tipo: 1, alt: 'Cadeira odontológica em consultório iluminado' },
    { img: 'radiografia.jpg', titulo: 'Diagnóstico por imagem', texto: 'Radiografias para planejar o tratamento antes de começar.', tipo: 4, alt: 'Radiografia odontológica panorâmica' },
    { img: 'exame.jpg', titulo: 'Prevenção em dia', texto: 'Limpeza e avaliação periódicas evitam tratamentos maiores.', tipo: 2, alt: 'Dentista examinando a boca de um paciente' },
    { img: 'labios.jpg', titulo: 'Seu sorriso, sem pressa', texto: 'Cada consulta tem a duração que o procedimento precisa.', tipo: 3, alt: 'Detalhe de lábios sorrindo' },
];
