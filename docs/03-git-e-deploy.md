# Git, GitHub, CI/CD e deploy (passo a passo)

## 1. Conceitos em 1 minuto

- **Git**: guarda o histórico do projeto em "fotos" chamadas **commits**.
- **Branch**: uma linha de trabalho paralela. A `main` é o que está no ar; cada funcionalidade nova nasce numa branch própria.
- **GitHub**: guarda o repositório na internet e permite **Pull Requests (PR)**: o pedido para juntar uma branch na `main`, com revisão e testes automáticos.
- **CI (Integração Contínua)**: a cada push, o GitHub Actions roda os testes, checa estilo e procura vulnerabilidades (`.github/workflows/ci.yml`).
- **CD (Entrega Contínua)**: quando um PR entra na `main` e o CI passou, as migrations rodam no banco da nuvem e o site é publicado na Vercel automaticamente.

## 2. Padrão de commits (Conventional Commits)

```
tipo(área): o que mudou, no imperativo

Corpo opcional explicando o PORQUÊ.
```
Tipos: `feat` (funcionalidade), `fix` (correção), `docs`, `style` (formatação), `refactor`, `test`, `chore` (manutenção), `ci`, `security`.
Exemplos reais deste projeto: `feat(banco): tabelas da disciplina, triggers…`, `test: testes automáticos de segurança…`.

## 3. Fluxo do dia a dia

Atualizar a `main` e criar uma branch:
```powershell
git switch main
```
```powershell
git pull
```
```powershell
git switch -c feat/nome-da-funcionalidade
```
Ver o que mudou, adicionar e commitar:
```powershell
git status
```
```powershell
git add caminho/do/arquivo
```
```powershell
git commit -m "feat(agenda): mostra horários livres por duração"
```
Enviar e abrir o Pull Request:
```powershell
git push -u origin feat/nome-da-funcionalidade
```
```powershell
gh pr create --fill
```
Acompanhar o CI do PR e, quando estiver verde, juntar com squash (o PR vira um commit limpo na `main`):
```powershell
gh pr checks --watch
```
```powershell
gh pr merge --squash --delete-branch
```

## 4. Primeira vez: publicar o repositório no GitHub

1. Instalar a GitHub CLI e entrar na sua conta (abre o navegador):
   ```powershell
   winget install --id GitHub.cli -e --source winget
   ```
   Feche e abra o terminal, depois:
   ```powershell
   gh auth login
   ```
   Escolha GitHub.com → HTTPS → Login with a web browser.
2. Criar o repositório **privado** e enviar a `main`:
   ```powershell
   gh repo create prodente-web --private --source . --push
   ```
3. Proteger a `main` (ninguém faz push direto; só entra por PR com o CI verde). Faça **depois** que o CI rodar
   pelo menos uma vez, senão os nomes dos checks não aparecem para escolher.
   - ⚠️ No plano gratuito, a proteção só **vale de verdade** em repositório **público**. Em repositório privado o
     GitHub deixa criar, mas avisa que não vai aplicar. Como estudante você ganha o **GitHub Pro de graça** pelo
     GitHub Education (education.github.com → *Get benefits* → *Student*), e aí funciona no privado também.
   - No repositório: **Settings → Rules → Rulesets → New ruleset → New branch ruleset**.
   - *Ruleset name*: `Proteger main` · *Enforcement status*: **Active**.
   - *Target branches* → **Add target → Include default branch** (é a `main`).
   - *Rules*: deixe marcados **Restrict deletions** e **Block force pushes**; marque **Require a pull request before merging**
     com *Required approvals* = **0** (trabalhando sozinha você não consegue aprovar o próprio PR);
     marque **Require status checks to pass** → **Add checks** → adicione os três:
     `PHP · estilo, testes e dependências`, `React · tipos, dependências e build` e
     `Varredura de segredos no histórico (gitleaks)`.
   - **Create**. Daí em diante, toda mudança segue o fluxo da seção 3 (branch → PR → CI verde → merge).
4. Ligar alertas de segurança: **Settings → Code security** → ative *Dependabot alerts*, *Dependabot security updates* e *Secret scanning*.

## 5. Banco na nuvem (Aiven, plano gratuito)

1. Crie a conta em aiven.io → **Create service → MySQL → Free plan** → escolha a região mais próxima disponível.
2. Na página do serviço copie **Host, Port, User (avnadmin), Password** e baixe o **CA certificate**.
3. Crie o banco e os dois usuários (no MySQL Workbench conectado à Aiven com SSL → "Use SSL: Require" e o arquivo CA):
   ```sql
   CREATE DATABASE prodente CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'prodente_app'@'%' IDENTIFIED BY '<senha forte 1>' REQUIRE SSL;
   CREATE USER 'prodente_migrator'@'%' IDENTIFIED BY '<senha forte 2>' REQUIRE SSL;
   GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON prodente.* TO 'prodente_app'@'%';
   GRANT ALL PRIVILEGES ON prodente.* TO 'prodente_migrator'@'%';
   ```
   Senha forte gerada pelo próprio Laravel:
   ```powershell
   php -r "echo bin2hex(random_bytes(20));"
   ```

## 6. Vercel (dois projetos: backend e frontend)

Cada pasta vira um projeto na Vercel:

- **prodente-api** (pasta `backend/`): o Laravel rodando como função PHP (`backend/vercel.json` + `backend/api/index.php`).
- **prodente** (pasta `frontend/`): o React já compilado (arquivos estáticos). Os `rewrites` de `frontend/vercel.json`
  repassam `/api`, `/sanctum` e `/google` para o **prodente-api**. Para o navegador tudo é um endereço só
  (`https://prodente.vercel.app`), então o cookie de login funciona sem CORS.

1. Instale a CLI e entre:
   ```powershell
   npm i -g vercel
   ```
   ```powershell
   vercel login
   ```
2. Crie o projeto do **backend** (responda: link to existing? **N**, nome `prodente-api`, diretório `./`):
   ```powershell
   cd C:\Prodent\prodente-web\backend
   ```
   ```powershell
   vercel link
   ```
3. Variáveis de ambiente do **prodente-api** (Vercel → prodente-api → **Settings → Environment Variables**), nunca no código:
   `APP_KEY` (gere com `php artisan key:generate --show`), `APP_URL=https://prodente-api.vercel.app`,
   `FRONTEND_URL=https://prodente.vercel.app`,
   `DB_CONNECTION=mysql`, `DB_HOST`, `DB_PORT`, `DB_DATABASE=prodente`, `DB_USERNAME=prodente_app`, `DB_PASSWORD`,
   `MYSQL_ATTR_SSL_CA=/var/task/user/storage/ca.pem` *(ou cole o CA conforme o guia do vercel-php)*,
   `SANCTUM_STATEFUL_DOMAINS=prodente.vercel.app`, `SESSION_DOMAIN` vazio,
   `TURNSTILE_SECRET_KEY` (chave real do painel da Cloudflare),
   `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI=https://prodente.vercel.app/google/callback`.
   As demais (APP_ENV=production, APP_DEBUG=false, sessão segura…) já estão em `backend/vercel.json`.
4. Publique o backend e anote o endereço que a Vercel mostrar:
   ```powershell
   vercel deploy --prod
   ```
5. Em `frontend/vercel.json`, troque `https://TROQUE-PELO-ENDERECO-DO-BACKEND.vercel.app` (3 vezes) pelo endereço do passo 4 e faça commit.
6. Crie o projeto do **frontend** (nome `prodente`; a Vercel detecta o Vite sozinha):
   ```powershell
   cd C:\Prodent\prodente-web\frontend
   ```
   ```powershell
   vercel link
   ```
   Variável de ambiente do **prodente**: `VITE_TURNSTILE_SITE_KEY` (a site key **pública** da Cloudflare).
   ```powershell
   vercel deploy --prod
   ```
7. Segredos do GitHub para o CD (**Settings → Secrets and variables → Actions → New repository secret**):
   `VERCEL_TOKEN` (Vercel → Account Settings → Tokens), `VERCEL_ORG_ID`,
   `VERCEL_PROJECT_ID_BACKEND` e `VERCEL_PROJECT_ID_FRONTEND` (cada um no arquivo `.vercel/project.json` da pasta correspondente),
   `PROD_APP_KEY`, `PROD_DB_HOST`, `PROD_DB_PORT`, `PROD_DB_DATABASE`, `PROD_DB_MIGRATOR_USERNAME`,
   `PROD_DB_MIGRATOR_PASSWORD`, `PROD_DB_CA_CERT` (conteúdo do arquivo CA).
8. A partir daí, todo merge na `main` roda as migrations e publica os dois projetos sozinho.

⚠️ O plano gratuito da Vercel (Hobby) é para uso não comercial. Para a clínica usar de verdade, use o plano Pro.
⚠️ O runtime PHP da Vercel (`vercel-php`) é mantido pela comunidade; confira a versão mais recente em github.com/vercel-community/php e ajuste `backend/vercel.json` se necessário.

## 7. Google Calendar (credenciais)

1. console.cloud.google.com → crie o projeto **Prodente**.
2. **APIs & Services → Library** → ative **Google Calendar API**.
3. **OAuth consent screen** → External → nome "Prodente", e-mail de suporte → Scopes: `.../auth/calendar.events`, `email`, `openid`
   → Test users: adicione o Gmail do Dr. Richard.
4. **Credentials → Create credentials → OAuth client ID → Web application**
   → Authorized redirect URIs: `http://localhost:5173/google/callback` (e depois `https://prodente.vercel.app/google/callback`).
5. Copie Client ID e Client Secret para o `backend/.env` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) e reinicie o `php artisan serve`.
6. Painel → **Integrações → Conectar Google Agenda**.

Em modo "Testing" o Google expira a autorização em 7 dias; para uso real, publique o app na tela de consentimento.
