# Prodente · Sistema web da clínica odontológica

Site de agendamento online + painel da clínica do Dr. Richard Normanha Medina (Januária – MG).
Trabalho de Sistemas de Informação (4º período).

| Requisito da atividade | Onde está |
|---|---|
| 1) Banco de dados estruturado | MySQL · tabelas da disciplina de Banco de Dados + triggers + view → `database/migrations`, DER em `docs/banco/der-prodente.drawio` |
| 2) Interface AJAX/JSON + framework de interface | React 19 + Tailwind CSS v4; todas as telas conversam com a API por AJAX (axios) em JSON → `resources/js` |
| 3) Framework PHP orientado a objetos | Laravel 13 (Models, Controllers, FormRequests, Resources, Services) → `app/` |
| 4) Login/Logout | `app/Http/Controllers/AuthController.php` + `resources/js/painel/LoginPage.tsx` |
| 4) CRUD | Pacientes, Atendimentos, Tipos de atendimento, Usuários → `app/Http/Controllers/*Controller.php` + telas do painel |
| 4) Integração externa | Google Calendar (OAuth 2.0 + API REST) → `app/Services/GoogleCalendar.php` |

## Rodar no seu computador

Pré-requisitos (já instalados nesta máquina): PHP 8.4 (Herd), Composer, Node, MySQL/MariaDB (XAMPP).

1. Ligue o MySQL do XAMPP (painel do XAMPP → **Start** em MySQL) ou rode:
   ```powershell
   C:\xampp\mysql\bin\mysqld.exe --defaults-file=C:\xampp\mysql\bin\my.ini --standalone
   ```
2. Na pasta do projeto, abra **dois** terminais.
   Terminal 1, o servidor PHP:
   ```powershell
   php artisan serve
   ```
   Terminal 2, o Vite (compila o React e recarrega a tela a cada alteração):
   ```powershell
   npm run dev
   ```
3. Abra http://localhost:8000 (site) e http://localhost:8000/painel (painel).
   Usuários de exemplo: `richard` (Admin) e `recepcao` (Recepção), senha `Prodente@2026` — **troque em produção**.

Recriar o banco do zero com os dados de exemplo:
```powershell
php artisan migrate:fresh --database=migrator --seed
```

Rodar os testes automáticos (21 testes de segurança e de regras da agenda):
```powershell
php artisan test
```

## Ver o banco de dados

MySQL Workbench → **+** (nova conexão) → Hostname `127.0.0.1`, Port `3306`, Username `root` (sem senha no XAMPP)
→ **Test Connection** → OK → abra a conexão → no painel à esquerda, banco **prodente_web**.
Clique com o botão direito numa tabela → **Select Rows** para ver os dados.
Repare que `paciente.InfAdicionais` aparece como texto cifrado (`eyJpdiI6…`): é a criptografia funcionando.

Pelo terminal:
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
