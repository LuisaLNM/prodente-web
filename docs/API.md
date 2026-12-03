# API JSON do Prodente

Todas as rotas começam com `/api`, recebem e devolvem JSON. O React usa o cliente `api` de
`frontend/src/lib/api.ts` (axios, com cookie de sessão + token CSRF automáticos).
Formatos dos objetos: `frontend/src/lib/types.ts`.

Erros:
- `422` validação → `{ message, errors: { campo: ["mensagem"] } }` (use `errosDeValidacao(e)`)
- `401` não logado · `403` sem permissão (não é Admin) · `404` não encontrado · `409` conflito (ex.: excluir paciente com histórico) · `429` excesso de tentativas
- Use `mensagemErro(e)` para mostrar uma mensagem amigável.

Listas paginadas: `{ data: [...], meta: { current_page, last_page, total, per_page } }` (tipo `Paginado<T>`).

## Público (sem login)

| Método | Rota | Parâmetros | Resposta |
|---|---|---|---|
| GET | `/publico/tipos` | — | `{ data: Tipo[] }` (só ativos) |
| GET | `/publico/calendario` | `tipo` (código), `mes` (`YYYY-MM`) | `{ dias: { "YYYY-MM-DD": DiaCalendario }, proximo: {data:"YYYY-MM-DD", hora:"HH:mm"} \| null, janelaDias: 60, expediente: {1:[[480,720],[810,1080]],...,6:[[480,720]]} }` |
| GET | `/publico/horarios` | `tipo`, `data` (`YYYY-MM-DD`) | `{ horarios: ["08:00","08:15",...], ocupados: [["08:00","08:45"],...], expediente: [["08:00","12:00"],["13:30","18:00"]] }` |
| POST | `/publico/agendamentos` | `{ nome, cpf, telefone, dataNasc?, endereco: {rua?, numero?, bairro, cidade, uf, cep?}, tipo, data, hora, consentimento: true, turnstile }` | `201 { protocolo: "PD-000123", dataHora, tipo, duracao }` |

`DiaCalendario.estado`: `fechado` (domingo), `indisponivel` (passado ou além de 60 dias), `livre`, `poucos` (≤ 4 horários), `lotado`. Para os três últimos também vêm `livres` (nº de horários) e `ocupacao` (0..1).

O agendamento público **nunca** devolve dados de um paciente existente. Limite: 3 por minuto por IP.

## Login

| Método | Rota | Corpo | Resposta |
|---|---|---|---|
| POST | `/login` | `{ login, senha, turnstile? }` | `{ usuario: UsuarioLogado }` · 422 `errors.login` com mensagem genérica |
| POST | `/logout` | — | `{ ok: true }` |
| GET | `/me` | — | `{ usuario: UsuarioLogado }` ou 401 |

Use `useAuth()` de `lib/auth.tsx` (`usuario`, `carregando`, `entrar`, `sair`). `usuario.admin` = perfil Admin.

## Painel (precisa de login)

| Método | Rota | Parâmetros / corpo | Resposta |
|---|---|---|---|
| GET | `/dashboard` | — | `{ hoje: Atendimento[], kpis: { atendimentosMes, atendimentosMesAnterior, pagamentosPendentes, novosPacientesMes, taxaFaltas (0..1), proximos7dias, receitaMes?*, receitaMesAnterior?* }, porTipo: [{nome, qtd}], receitaPorMes?*: [{mes:"YYYY-MM", total, qtd}], porMetodo?*: [{metodo, total}] }` (* só Admin) |
| GET | `/pacientes` | `busca?` (nome, CPF ou telefone), `page?`, `por_pagina?` (máx 100) | `Paginado<PacienteResumo>` |
| POST | `/pacientes` | `{ cpf, nome, telefone?, dataNasc?, infAdicionais?, endereco: {...} }` | `201 Paciente` (em `data`) |
| GET | `/pacientes/{id}` | id = Uuid | `{ data: Paciente }` com `atendimentos` (mais recente primeiro) |
| PUT | `/pacientes/{id}` | igual ao POST, **sem** `cpf` (CPF não muda) | `{ data: Paciente }` |
| DELETE | `/pacientes/{id}` | — (só Admin) | `204` ou `409` se tiver histórico |
| GET | `/atendimentos` | `de?`, `ate?` (`YYYY-MM-DD`), `status?`, `paciente?` (Uuid), `tipo?`, `busca?` (nome do paciente), `pendentes?=1`, `ordem?` (`asc`/`desc`), `page?`, `por_pagina?` (máx 300) | `Paginado<Atendimento>` |
| POST | `/atendimentos` | `{ paciente (Uuid), tipo, data, hora, status?, valor?, metodoPagamento?, observacoes? }` | `201 { data: Atendimento }` · 422 `errors.hora` se o horário não couber |
| GET | `/atendimentos/{id}` | — | `{ data: Atendimento }` |
| PUT | `/atendimentos/{id}` | qualquer subconjunto de `{ tipo, data, hora, status, valor, metodoPagamento, observacoes }` | `{ data: Atendimento }` |
| DELETE | `/atendimentos/{id}` | — (só Admin) | `204` |
| GET | `/agenda/horarios` | `tipo`, `data`, `ignorar?` (id do atendimento sendo remarcado) | `{ horarios: ["HH:mm"] }` (permite datas passadas, para lançamento retroativo) |
| GET | `/tipos` | — | `{ data: Tipo[] }` (inclui inativos) |
| POST/PUT | `/tipos`, `/tipos/{codigo}` | `{ nome, duracao (múltiplo de 15), descricao?, valor?, ativo }` (só Admin) | `Tipo` |
| DELETE | `/tipos/{codigo}` | (só Admin) | `204` / `409` se já usado |
| GET | `/usuarios` | (só Admin) | `{ data: Usuario[] }` |
| POST/PUT | `/usuarios`, `/usuarios/{id}` | `{ nome, login, email?, perfil: 'Admin'\|'Recepcao', ativo, senha? }` (senha obrigatória ao criar; mín. 10, maiúscula, minúscula, número, símbolo) | `Usuario` |
| DELETE | `/usuarios/{id}` | (só Admin) | `204` / `409` |
| GET | `/auditoria` | (só Admin) | `{ data: [{ id, quando, usuario, acao, entidade, registro }] }` |
| GET | `/google` | (só Admin) | `{ configurado, conectado, email, conectadoEm }` |
| DELETE | `/google` | (só Admin) | `{ ok: true }` |

Conectar o Google: link normal (não AJAX) para **`/google/conectar`** (sai do site, vai ao Google e volta para
`/painel/integracoes?google=ok|erro|cancelado`).

Regras de agenda: seg–sex 08:00–12:00 e 13:30–18:00, sábado 08:00–12:00, domingo fechado; inícios de 15 em 15 min;
o atendimento inteiro precisa caber no bloco; sem sobreposição com atendimentos não cancelados.
