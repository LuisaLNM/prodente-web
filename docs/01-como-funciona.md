# Como o Prodente funciona (explicação do código)

## 1. Visão geral

O projeto é dividido em duas pastas independentes:

- **`frontend/`**: o React (as telas). Roda no navegador.
- **`backend/`**: o Laravel (a API). Roda no servidor e é o único que fala com o MySQL.

```
Navegador                                       Servidor (Laravel, pasta backend/)                     MySQL
React (frontend/src) ── AJAX/JSON ──▶ routes/api.php ─▶ Middleware ─▶ Controller ─▶ Model ─▶ tabelas
                     ◀── JSON ──────  API Resource ◀─────────────────────────────────┘          triggers
```

- O navegador baixa **uma única página HTML** (`frontend/index.html`), que carrega o React (`frontend/src/app.tsx`).
- O React decide qual tela mostrar pela URL (`frontend/src/Rotas.tsx`) e busca os dados chamando a API por **AJAX** (axios), recebendo **JSON**.
- **Como os dois se encontram:** em desenvolvimento o site abre em `http://localhost:5173` (Vite). Tudo que começa com
  `/api`, `/sanctum` ou `/google` o Vite repassa para o Laravel em `http://127.0.0.1:8000` (o *proxy* em `frontend/vite.config.ts`).
  Na Vercel, o mesmo papel é feito pelos `rewrites` de `frontend/vercel.json`. Assim o navegador acha que site e API são
  o mesmo endereço: o cookie de sessão e o token CSRF funcionam sem abrir CORS para outros sites.
- O Laravel recebe cada requisição em `backend/routes/api.php`, passa pelos **middlewares** (login, limite de requisições, cabeçalhos de segurança), chega no **Controller**, que valida com um **FormRequest**, lê/grava pelos **Models** (Eloquent) e responde com um **API Resource** (o formato exato do JSON).
- O MySQL guarda os dados e aplica as **triggers** da disciplina como última barreira.

## 2. Exemplo completo: o que acontece no login

1. A pessoa digita usuário e senha em `/painel/login` e clica em Entrar.
2. `lib/auth.tsx → entrar()` chama `GET /sanctum/csrf-cookie` (o Laravel cria o cookie `XSRF-TOKEN`) e depois `POST /api/login` com `{login, senha, turnstile}`.
   O axios copia o cookie `XSRF-TOKEN` para o cabeçalho `X-XSRF-TOKEN` (proteção CSRF).
3. `routes/api.php` → a rota tem `throttle:login`: mais de 5 tentativas por minuto → resposta 429.
4. `AuthController@login`:
   - valida os campos (`$request->validate`);
   - confere o Turnstile com a Cloudflare (`app/Support/Turnstile.php`);
   - busca o usuário; se não existe, calcula um hash mesmo assim (para demorar o mesmo tempo) e responde a mensagem genérica;
   - se a conta está bloqueada, recusa;
   - `Hash::check` compara a senha digitada com o hash Argon2id do banco; errou → soma `TentativasFalhas` (na 5ª bloqueia por 15 min);
   - acertou → zera as tentativas, grava `UltimoLogin`, `Auth::login()` e `session()->regenerate()` (sessão nova, contra *session fixation*);
   - grava `login` no `log_auditoria`.
5. A resposta traz o usuário (via `UsuarioResource`, sem a senha) e o cookie de sessão `HttpOnly`.
6. Daí em diante, toda chamada do painel leva o cookie automaticamente; o middleware `auth:sanctum` confere a sessão.

## 3. Backend (pasta `backend/app/`)

| Arquivo | Papel |
|---|---|
| `Models/Endereco, Paciente, TipoAtendimento, Usuario, Atendimento` | Uma classe por tabela. Informam o nome real da tabela/chave (`$table`, `$primaryKey`), os campos liberados para preenchimento (`$fillable`), conversões (`casts`: datas, `encrypted`, `hashed`) e relacionamentos (`belongsTo`, `hasMany`). |
| `Models/IntegracaoGoogle, Consentimento, LogAuditoria` | Tabelas novas (Google, LGPD, auditoria). `LogAuditoria::registrar()` grava quem fez o quê. |
| `Services/Agenda.php` | Regras da agenda em PHP: expediente, passo de 15 min, horários livres de um dia, resumo do mês, próximo horário livre, "cabe neste horário?". Faz **uma** consulta por período e calcula em memória. |
| `Services/GoogleCalendar.php` | Integração externa: monta a URL de autorização OAuth, troca o código por token, renova o token de acesso e cria/atualiza/apaga eventos na agenda dos admins. |
| `Http/Controllers/AuthController` | Login, logout e "quem sou eu" (`/api/me`). |
| `Http/Controllers/PublicoController` | Rotas sem login: tipos, calendário do mês, horários do dia e o agendamento online. |
| `Http/Controllers/PacienteController` | CRUD de pacientes (listar com busca e paginação, ver ficha, criar, editar, excluir). |
| `Http/Controllers/AtendimentoController` | CRUD de atendimentos + horários livres para remarcar. Usa uma trava (`Cache::lock`) para duas pessoas não pegarem o mesmo horário. |
| `Http/Controllers/TipoAtendimentoController, UsuarioController` | CRUD de tipos e de usuários (escrita só para Admin). |
| `Http/Controllers/DashboardController` | Números do painel (contagens e somas feitas no banco com `GROUP BY`). |
| `Http/Controllers/GoogleController` | Conectar/desconectar a agenda Google; o `state` aleatório protege o retorno do OAuth. |
| `Http/Requests/*` | Validação de cada formulário no servidor + mensagens em português. |
| `Http/Resources/*` | Formato do JSON de saída (camelCase para o React, sem campos sensíveis). |
| `Http/Middleware/SecurityHeaders.php` | CSP com nonce, HSTS e demais cabeçalhos. |
| `Rules/CpfValido.php` + `Support/Cpf.php` | Cálculo dos dígitos verificadores do CPF. |
| `Providers/AppServiceProvider.php` | Regras globais: limite de requisições, perfil Admin (`Gate`), senha forte, HTTPS em produção. |
| `backend/bootstrap/app.php` | Liga as rotas, os middlewares e o tratamento de erros (mensagens dos triggers viram 422; erro inesperado vira mensagem genérica). |

## 4. Banco (pasta `backend/database/`)

| Arquivo | Papel |
|---|---|
| `migrations/2026_12_02_000010_create_tabelas_prodente.php` | As 5 tabelas da disciplina, em SQL puro, com os acréscimos marcados `-- [WEB]`. |
| `migrations/2026_12_02_000020_create_regras_de_negocio.php` | Procedure `valida_atendimento`, 4 triggers e a view `vw_agenda`. |
| `migrations/2026_12_02_000030_create_tabelas_sistema.php` | `integracao_google`, `consentimento`, `log_auditoria`. |
| `seeders/DatabaseSeeder.php` | Dados de exemplo: os da disciplina + agenda gerada em torno da data de hoje. |

Por que dois usuários de banco? O site roda com `prodente_app`, que **não consegue** apagar ou alterar tabelas. Se alguém um dia conseguisse injetar SQL, não teria como dar `DROP TABLE`. Só as migrations usam `prodente_migrator`.

## 5. Frontend (pasta `frontend/`)

| Pasta / arquivo | Papel |
|---|---|
| `index.html` | A única página HTML; carrega `src/app.tsx`. |
| `vite.config.ts` | Configuração do Vite (React + Tailwind) e o *proxy* para o backend. |
| `vercel.json` | Publicação na Vercel: repasse de `/api` para o backend, cabeçalhos de segurança (CSP, HSTS…) e `noindex` no painel. |
| `.env` | Só valores **públicos** (`VITE_TURNSTILE_SITE_KEY`): tudo que começa com `VITE_` vai para o navegador. |
| `src/app.tsx` | Ponto de entrada: só liga o React na `<div id="root">`. |
| `src/Rotas.tsx` | Cache das requisições (TanStack Query), login (AuthProvider) e as rotas de cada tela. |
| `src/lib/api.ts` | O cliente AJAX (axios) configurado com cookie de sessão e token CSRF; transforma erros da API em mensagens amigáveis. |
| `src/lib/auth.tsx` | Guarda quem está logado e oferece `entrar()` / `sair()`. |
| `src/lib/types.ts` | Os formatos do JSON que a API devolve (TypeScript avisa se usarmos um campo errado). |
| `src/lib/format.ts` | Máscaras de CPF/telefone/CEP, validação de CPF e formatação de datas e dinheiro. |
| `src/lib/Turnstile.tsx` | O widget anti-robô da Cloudflare. |
| `src/site/` | Site público, agendamento em 3 passos, páginas legais e banner de cookies. |
| `src/painel/` | Login e painel da clínica (dashboard, agenda semanal, atendimentos, pacientes, tipos, usuários, integrações, auditoria). |

Como uma tela busca dados (exemplo do painel):
```tsx
const { data, isLoading } = useQuery({
  queryKey: ['pacientes', busca, pagina],              // identifica este pedaço de cache
  queryFn: () => api.get('/pacientes', { params: { busca, page: pagina } }).then(r => r.data),
});
```
E como grava:
```tsx
const salvar = useMutation({
  mutationFn: (dados) => api.post('/pacientes', dados),     // AJAX POST com JSON
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pacientes'] }), // recarrega a lista
});
```

## 6. Tailwind CSS

Em vez de escrever CSS em arquivos separados, cada elemento recebe classes utilitárias:
`<button class="h-11 rounded-full bg-btn px-5 text-on-btn">`. As cores da marca (verde Prodente, modo escuro)
foram definidas uma vez em `frontend/src/styles/app.css` (bloco `@theme`) e viram classes como `bg-brand` e `text-ink-2`.
