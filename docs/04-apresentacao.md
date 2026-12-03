# Roteiro da apresentação (sexta-feira)

Tempo sugerido: 10 a 12 minutos. Cada bloco diz **o que mostrar**, **o que falar** e **qual requisito cumpre**.

## Antes de começar (checklist, 15 min antes)

1. Ligar o MySQL do XAMPP (painel do XAMPP → **Start** em MySQL).
2. Terminal 1, na pasta do **backend**:
   ```powershell
   cd C:\Prodent\prodente-web\backend
   ```
   Recriar o banco com a agenda em volta do dia de hoje:
   ```powershell
   php artisan migrate:fresh --database=migrator --seed
   ```
   ```powershell
   php artisan serve
   ```
3. Terminal 2, na pasta do **frontend**:
   ```powershell
   cd C:\Prodent\prodente-web\frontend
   ```
   ```powershell
   npm run dev
   ```
4. Abrir no navegador, cada um numa aba:
   - http://localhost:5173 (site)
   - http://localhost:5173/painel (painel, ainda deslogado)
   - MySQL Workbench conectado em `127.0.0.1` / `root`, banco `prodente_web`
   - `docs/banco/der-prodente.png`
   - o repositório no GitHub (aba **Actions**), se já estiver publicado
5. Rodar os testes uma vez (no terminal do backend, com o servidor parado ou num terceiro terminal em `backend`):
   ```powershell
   php artisan test
   ```
6. Plano B, sem internet: tudo acima funciona offline (fontes e imagens são servidas pelo próprio site). Só o Google Agenda e o deploy precisam de internet.

## 1. O problema e a solução (1 min)

- **Falar:** "A clínica Prodente marcava tudo por telefone e caderno. Fizemos um site onde o paciente agenda sozinho e um painel onde a clínica gerencia pacientes, agenda e faturamento, sincronizado com o Google Agenda do dentista."
- **Mostrar:** a home do site rolando (animações de entrada, modo claro/escuro).

## 2. Banco de dados (2 min) · requisito 1

- **Mostrar:** o DER (`der-prodente.png`).
- **Falar:**
  - Verde = as 5 tabelas da disciplina de Banco de Dados (paciente, endereco, atendimento, tipo_atendimento, usuario).
  - Azul = tabelas novas que o site precisou: integração Google, consentimento LGPD e log de auditoria.
  - Cinza = tabelas internas do Laravel (sessões, cache).
  - As regras da disciplina continuam **dentro do banco**: a procedure `valida_atendimento` e as triggers impedem atendimento fora do expediente, valor negativo ou status inválido, mesmo que alguém pule o site.
- **Mostrar no Workbench:**
  - `SELECT * FROM vw_agenda LIMIT 10;` (a view).
  - `SELECT Nome, InfAdicionais FROM paciente LIMIT 3;` → `InfAdicionais` aparece cifrado.
  - `SELECT Login, Senha FROM usuario;` → senhas como `$argon2id$…`, nunca em texto.

## 3. Agendamento online (2 min) · requisito 2 (AJAX/JSON + React/Tailwind)

1. Site → **Agendar consulta**.
2. Escolher o tipo (ex.: Limpeza). O calendário pinta os dias livres, com poucos horários ou lotados.
3. Clicar num dia → aparecem os horários livres. **Falar:** "Cada clique é uma requisição AJAX que devolve JSON; a página nunca recarrega."
4. **Mostrar o JSON:** F12 → aba **Network (Rede)** → clicar em `horarios?...` → **Response**.
5. Preencher os dados com um CPF válido. Mostrar que o checkbox de consentimento LGPD é obrigatório e vem desmarcado.
6. Confirmar → aparece o protocolo `PD-000…`.

## 4. Painel: login, logout e CRUD (3 min) · requisitos 3 e 4

1. `/painel` → entrar com `richard` / `Prodente@2026`.
2. **Dashboard:** números do dia e faturamento. **Falar:** "A Recepção não vê faturamento; isso é checado no servidor, não só escondido na tela."
3. **Agenda:** o agendamento feito no passo 3 já aparece, com origem "Site".
4. **Pacientes:**
   - **Create:** cadastrar um paciente (CPF, endereço; o CEP preenche a cidade).
   - **Read:** buscar pelo nome e abrir a ficha.
   - **Update:** editar o telefone.
   - **Delete:** excluir um paciente sem histórico. Mostrar também que um paciente **com** histórico não pode ser excluído (mensagem de proteção).
5. **Atendimentos:** remarcar um horário. Tentar marcar no horário do almoço → o sistema recusa.
6. **Sair (logout)** → tentar abrir `/painel/pacientes` → volta para o login.
7. **Falar sobre o OO no Laravel:** abrir `backend/app/Http/Controllers/PacienteController.php` e mostrar o fluxo
   *Request valida → Model grava → Resource formata o JSON* (ver `docs/01-como-funciona.md`).

## 5. Integração externa: Google Agenda (1 min) · requisito 4

- Painel → **Integrações → Conectar Google Agenda** → autorizar com a conta Google.
- Criar um atendimento e mostrar o evento no celular / no Google Agenda.
- **Falar:** "Por privacidade, o evento leva só o primeiro nome do paciente e o tipo do atendimento."
- **Se não houver internet ou credenciais:** mostrar `backend/app/Services/GoogleCalendar.php` e explicar o OAuth 2.0
  (o dentista autoriza → o Google devolve um código → o servidor troca por um token guardado **cifrado**).

## 6. Segurança (2 min)

- **Rodar ao vivo:**
  ```powershell
  php artisan test
  ```
  35 testes verdes: SQL Injection, XSS, IDOR, força bruta, mass assignment, senha com hash, usuário desativado, agendamento fora da janela…
- **Demonstrar ao vivo:**
  - errar a senha 6 vezes → bloqueio;
  - digitar `' OR 1=1 --` na busca de pacientes → nada vaza;
  - F12 → **Network** → **Headers** de qualquer resposta → CSP, HSTS, X-Frame-Options.
- **Falar:** a tabela de `docs/02-seguranca.md` (cada risco → onde está no código → qual teste prova).
- **LGPD:** mostrar o banner de cookies e as páginas Privacidade, Termos, Cancelamento e Cookies no rodapé.

## 7. Git e CI/CD (1 min)

- GitHub → aba **Actions**: cada push roda estilo (Pint), testes em MySQL 8.4, `composer audit`, `npm audit`, build, procura de segredos no JavaScript e gitleaks.
- **Falar:** "Ninguém faz push direto na main: cada funcionalidade vira uma branch e um Pull Request; só entra se o CI estiver verde, e aí o deploy na Vercel é automático."
- Mostrar o histórico com Conventional Commits:
  ```powershell
  git log --oneline
  ```

## Perguntas prováveis da banca

| Pergunta | Resposta curta |
|---|---|
| Por que Laravel e React separados? | Ficam em pastas e projetos separados (`backend/` e `frontend/`): o Laravel é só API JSON e o React cuida da tela. Isso cumpre o requisito de AJAX/JSON, deixa cada parte testável e cada uma é publicada sozinha. |
| E se dois pacientes pegarem o mesmo horário ao mesmo tempo? | Trava (`Cache::lock`) + transação + verificação de novo dentro da trava; a trigger no banco é a última barreira. |
| Onde a senha fica? | Só o hash Argon2id. Nem nós sabemos a senha. |
| O CPF aparece na URL? | Não. O paciente é identificado por um UUID aleatório; o CPF na URL dá 404 (há teste para isso). |
| O que acontece se o servidor der erro? | O usuário vê "Erro interno" com um código; o detalhe fica só no log do servidor. |
| Por que MariaDB no local e MySQL na nuvem? | São compatíveis; o CI testa em MySQL 8.4, que é a versão de produção. |

---

## Anexo: vídeo do hero com Higgsfield

Gere um vídeo curto (5 a 8 s, sem pessoas reconhecíveis, sem texto na imagem) para o fundo da home. Prompts em inglês funcionam melhor:

1. **Hero principal:**
   `Slow cinematic dolly-in through a bright, minimalist modern dental clinic, soft morning daylight through large windows, white and sage-green palette, shallow depth of field, clean surfaces, calm and premium mood, no people, no text, 24fps, seamless loop`
2. **Detalhe (seção Tratamentos):**
   `Macro shot of sterile dental instruments on a matte white tray, gentle rack focus, soft green rim light, slow parallax camera move, clinical and elegant, no text`
3. **Seção Agendamento:**
   `Top-down slow pan over a minimalist reception desk with a tablet showing a calendar, potted plant, warm natural light, soft shadows, calm, no faces, no logos, no text`

Depois de gerar:

1. Exporte em MP4 (H.264), 1920×1080, com menos de 4 MB.
2. Salve como `frontend/public/video/hero.mp4` e uma imagem do primeiro quadro como `frontend/public/video/hero.jpg`.
3. No hero, use:
   ```html
   <video autoplay muted loop playsinline poster="/video/hero.jpg"><source src="/video/hero.mp4" type="video/mp4"></video>
   ```
   Para quem ativa "reduzir movimento" no sistema, mostre só o poster (o CSS do projeto já trata `prefers-reduced-motion`).
4. O arquivo fica no próprio site, sem SDK de terceiros, então a política de cookies não muda.
