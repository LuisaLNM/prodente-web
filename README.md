# Prodente · Sistema web da clínica odontológica

Site de agendamento online + painel da clínica do Dr. Richard Normanha Medina (Januária – MG).
Trabalho de Sistemas de Informação (4º período).

## Estrutura do repositório

```
prodente-web/
├── backend/    Laravel 13 (PHP): API JSON, regras de negócio, segurança, banco (migrations, seeders), testes
├── frontend/   React 19 + TypeScript + Tailwind CSS v4 (Vite): site público e painel da clínica
├── docs/       DER, explicação do código, segurança, Git/deploy, roteiro da apresentação
└── .github/    CI/CD (GitHub Actions) e Dependabot
```

As duas partes são projetos independentes, cada um com suas dependências (`backend/composer.json`, `frontend/package.json`).
O React conversa com o Laravel **somente** por AJAX/JSON nas rotas `/api/...`.

| Requisito da atividade | Onde está |
|---|---|
| 1) Banco de dados estruturado | MySQL · tabelas da disciplina de Banco de Dados + triggers + view → `backend/database/migrations`, DER em `docs/banco/der-prodente.drawio` |
| 2) Interface AJAX/JSON + framework de interface | React 19 + Tailwind CSS v4; todas as telas conversam com a API por AJAX (axios) em JSON → `frontend/src` |
| 3) Framework PHP orientado a objetos | Laravel 13 (Models, Controllers, FormRequests, Resources, Services) → `backend/app` |
| 4) Login/Logout | `backend/app/Http/Controllers/AuthController.php` + `frontend/src/painel/LoginPage.tsx` |
| 4) CRUD | Pacientes, Atendimentos, Tipos de atendimento, Usuários → `backend/app/Http/Controllers/*Controller.php` + telas em `frontend/src/painel` |
| 4) Integração externa | Google Calendar (OAuth 2.0 + API REST) → `backend/app/Services/GoogleCalendar.php` |

## Rodar no seu computador

Pré-requisitos (já instalados nesta máquina): PHP 8.4 (Herd), Composer, Node, MySQL/MariaDB (XAMPP).

1. Ligue o MySQL do XAMPP (painel do XAMPP → **Start** em MySQL) ou rode:
   ```powershell
   C:\xampp\mysql\bin\mysqld.exe --defaults-file=C:\xampp\mysql\bin\my.ini --standalone
   ```
2. Abra **dois** terminais.
   Terminal 1, o **backend** (API Laravel na porta 8000):
   ```powershell
   cd C:\Prodent\prodente-web\backend
   ```
   ```powershell
   php artisan serve
   ```
   Terminal 2, o **frontend** (React na porta 5173, recarrega a tela a cada alteração):
   ```powershell
   cd C:\Prodent\prodente-web\frontend
   ```
   ```powershell
   npm run dev
   ```
3. Abra **http://localhost:5173** (site) e **http://localhost:5173/painel** (painel).
   Usuários de exemplo: `richard` (Admin) e `recepcao` (Recepção), senha `Prodente@2026` — **troque em produção**.

> Por que tudo pelo endereço 5173? O Vite repassa (proxy) para o Laravel as chamadas que começam com
> `/api`, `/sanctum` e `/google` (veja `frontend/vite.config.ts`). Para o navegador, site e API têm o mesmo
> endereço, e o cookie de login funciona sem liberar CORS.

Primeira vez num computador novo:
```powershell
cd C:\Prodent\prodente-web\backend
```
```powershell
composer install
```
```powershell
cd C:\Prodent\prodente-web\frontend
```
```powershell
npm install
```
Copie `backend/.env.example` para `backend/.env` (preencha a senha do banco e rode `php artisan key:generate`)
e `frontend/.env.example` para `frontend/.env`.

Recriar o banco do zero com os dados de exemplo (dentro de `backend`):
```powershell
php artisan migrate:fresh --database=migrator --seed
```

Rodar os testes automáticos (40 testes: segurança, regras da agenda, ordem das ações, CPF e Google Agenda simulado; dentro de `backend`):
```powershell
php artisan test
```

Checar os tipos e gerar o build do React (dentro de `frontend`):
```powershell
npm run build
```

## Ver o banco de dados

MySQL Workbench → **+** (nova conexão) → Hostname `127.0.0.1`, Port `3306`, Username `root` (sem senha no XAMPP)
→ **Test Connection** → OK → abra a conexão → no painel à esquerda, banco **prodente_web**.
Clique com o botão direito numa tabela → **Select Rows** para ver os dados.
Repare que `paciente.InfAdicionais` aparece como texto cifrado (`eyJpdiI6…`): é a criptografia funcionando.

Pelo terminal (dentro de `backend`):
```powershell
php artisan db:show
```
```powershell
php artisan db:table paciente
```

## Documentação

- [Plano de implementação](../PLANO-DE-IMPLEMENTACAO.md)
- [API JSON (todas as rotas)](docs/API.md)
- [Como o código funciona](docs/01-como-funciona.md)
- [Segurança e LGPD](docs/02-seguranca.md)
- [Git, GitHub, CI/CD e deploy](docs/03-git-e-deploy.md)
- [Roteiro da apresentação](docs/04-apresentacao.md)
