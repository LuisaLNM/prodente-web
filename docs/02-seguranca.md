# Segurança e LGPD no Prodente

Cada item aponta **onde está no código** e **qual teste automático prova** (`backend/tests/Feature/SegurancaTest.php`, rode com `php artisan test` dentro de `backend`).

## 1. Vulnerabilidades verificadas

| Risco | O que foi feito | Onde | Teste |
|---|---|---|---|
| Secrets expostos no frontend | O frontend é um projeto separado e só recebe valores públicos (`frontend/.env`, só `VITE_TURNSTILE_SITE_KEY`). Segredos ficam em `backend/.env` e nas variáveis da Vercel. O CI procura segredos no JavaScript publicado e no histórico do Git (gitleaks) | `frontend/.env.example`, `.github/workflows/ci.yml` | CI: "Nenhum segredo dentro do JavaScript" |
| Entradas sem validação | Toda rota valida no servidor com FormRequest (CPF com dígito verificador, telefone, datas, listas fechadas, tamanhos máximos) | `app/Http/Requests/*`, `app/Rules/CpfValido.php` | `test_cpf_invalido_e_recusado` |
| SQL Injection | Eloquent/Query Builder com *prepared statements*; ordenação só aceita `asc`/`desc`; `%` e `_` escapados no LIKE | `PacienteController@index`, `AtendimentoController@index` | `test_busca_com_sql_injection_nao_quebra_nem_vaza` |
| Prompt Injection | Não se aplica: o sistema não usa IA/LLM. Se um dia usar, a entrada do usuário nunca deve virar instrução do modelo nem acessar dados sem as mesmas Policies da API | — | — |
| XSS armazenado e refletido | Nome só aceita letras; React escapa todo texto; proibido `dangerouslySetInnerHTML`; CSP do site só aceita scripts do próprio domínio (sem scripts inline); a API responde só JSON com `default-src 'none'` | `PacienteRequest`, `frontend/vercel.json`, `SecurityHeaders.php` | `test_nome_com_script_e_recusado`, `test_cabecalhos_de_seguranca` |
| IDOR / BOLA | Paciente é acessado pelo `Uuid` aleatório, nunca pelo CPF; ações de Admin passam por `Gate::authorize('admin')` / `can:admin`; Recepção não vê faturamento | `Paciente::getRouteKeyName`, `routes/api.php`, `AppServiceProvider` | `test_paciente_nao_e_acessivel_pelo_cpf_na_url`, `test_recepcao_nao_acessa_rotas_de_admin` |
| SSRF | O servidor só chama URLs fixas no código (Google e Cloudflare), sem seguir redirecionamentos e com timeout | `GoogleCalendar.php`, `Turnstile.php` | — (revisão de código) |
| Senhas em texto puro | Argon2id (cast `hashed`); rehash automático se o algoritmo mudar; `Senha` em `$hidden` e fora do Resource | `Usuario.php`, `AuthController` | `test_senhas_estao_com_hash_argon2id_no_banco`, `test_login_correto_funciona_e_nao_devolve_a_senha` |
| DoS / DDoS | Rate limit por IP e por rota (login 5/min, agendamento 3/min e 15/dia, API 180/min); paginação com teto; borda da Vercel | `AppServiceProvider::boot` | `test_rate_limit_no_login` |
| Enumeração e rotas administrativas | Mesma mensagem e mesmo tempo para usuário inexistente e senha errada; agendamento público nunca revela se o CPF já é paciente; painel com `noindex`; `/api/qualquer-coisa` → 404 genérico | `AuthController`, `PublicoController@agendar`, `routes/api.php` | `test_mensagem_de_erro_e_igual…`, `test_agendamento_publico_nao_revela_paciente_existente`, `test_rota_inexistente_da_api_nao_revela_detalhes` |
| Mensagens de erro que vazam dados | `APP_DEBUG=false` em produção; erro inesperado → `{"message":"Erro interno","id":…}` e o detalhe só no log | `bootstrap/app.php` | — |

## 2. Lista de proteções

| Item | Como |
|---|---|
| Esconder API keys | `backend/.env` e `frontend/.env` no `.gitignore`; o frontend só tem chaves públicas; variáveis na Vercel e no GitHub Secrets |
| Limpar secrets do git | gitleaks no CI. Se vazar: **troque a chave primeiro**, depois limpe o histórico com `git filter-repo` |
| Public key do banco / RLS | No Supabase o navegador fala com o banco usando uma chave pública e o RLS filtra as linhas. Aqui o navegador **nunca** fala com o MySQL. Equivalentes: usuário `prodente_app` com privilégio mínimo (sem DROP/ALTER/GRANT), usuário `prodente_migrator` só para migrations, Policies/Gates no Laravel, TLS obrigatório com a Aiven |
| Criptografia de dados sensíveis | `InfAdicionais`, `Observacoes`, token do Google e conteúdo da sessão: AES-256 com a `APP_KEY` |
| Auth server-side | Sessão validada pelo Laravel em toda rota `auth:sanctum`; o React só esconde telas |
| Restringir acesso aos registros | Perfis Admin/Recepção; listagem mostra CPF mascarado e não mostra dados de saúde |
| Bloquear mass assignment | `$fillable` explícito; `Perfil`, `Ativo`, `CPFpaciente`, `CodUsuario`, `Origem` atribuídos só pelo servidor; CPF `prohibited` na edição |
| Proteger cookies da sessão | HttpOnly, `SameSite=Lax`, `Secure` em produção, sessão criptografada, nova sessão no login, invalidada no logout |
| Hash nas senhas | Argon2id |
| Rate limit no login | 5/min por login+IP e 20/min por IP; bloqueio de 15 min após 5 erros |
| Bot protection | Cloudflare Turnstile no login e no agendamento (validado no servidor) |
| Queries parametrizadas | Eloquent / Query Builder |
| Validação dos inputs | FormRequests (servidor) + Zod (navegador, só conforto) |
| Restringir uploads | O sistema não recebe arquivos (superfície de ataque zero) |
| Trim na resposta da API | API Resources escolhem cada campo |
| Security headers | Site: `frontend/vercel.json`. API: `SecurityHeaders.php`. CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, COOP; `X-Powered-By` removido |
| Forçar HTTPS | Vercel + HSTS + `URL::forceScheme('https')` |
| Scan de dependências | `composer audit`, `npm audit`, Dependabot, `.npmrc` com `ignore-scripts=true` (pacotes não executam scripts ao instalar) |

## 3. Os 16 temas

| # | Tema | O que é | No Prodente |
|---|---|---|---|
| 1 | Spear phishing | E-mail falso feito sob medida para uma pessoa da equipe | Login só pelo site com Turnstile; sem "link mágico" por e-mail; bloqueio por tentativas; orientar a equipe a nunca digitar a senha fora do domínio oficial |
| 2 | Ransomware (simétrica + assimétrica) | Vírus cifra os arquivos com AES e protege a chave AES com RSA do atacante | Os dados ficam num banco gerenciado com backup diário (Aiven) e o código no GitHub: nada importante fica só no computador da clínica |
| 3 | Colisão de hash | Dois dados diferentes com o mesmo hash (MD5, SHA-1 quebrados) | Argon2id para senhas, SHA-256/HMAC para IP, AES-256 + HMAC na criptografia do Laravel |
| 4 | SQL Injection | Comando SQL escondido num campo | Queries parametrizadas + lista fechada para ordenação + teste automático |
| 5 | XSS armazenado e refletido | Script injetado que roda no navegador de outra pessoa | Validação + React escapa + CSP com nonce + teste |
| 6 | Quebra de autenticação / sessão | Roubar ou fixar a sessão de alguém | Cookie HttpOnly/Secure/SameSite, sessão nova no login, logout invalida no servidor, expiração por inatividade |
| 7 | IDOR | Trocar o id na URL e ver dado alheio | Uuid aleatório + Policies + teste |
| 8 | Dicionário e força bruta contra hashes | Testar milhões de senhas | Argon2id é lento de propósito (64 MB de memória por tentativa), rate limit, bloqueio, senha forte e checagem de senha vazada (`Password::uncompromised()`) |
| 9 | MitM via ARP spoofing | Atacante na mesma rede Wi-Fi intercepta o tráfego | HTTPS obrigatório + HSTS; TLS também entre servidor e banco |
| 10 | DDoS por amplificação de DNS | Respostas DNS grandes refletidas contra a vítima | Ataque de rede contra a infraestrutura; a borda da Vercel absorve; não temos servidor DNS aberto |
| 11 | Varredura de portas | Procurar serviços abertos no servidor | Serverless: não existe servidor nosso com portas abertas; banco só aceita TLS com usuário e senha |
| 12 | Spoofing de e-mail | E-mail falso com o remetente da clínica | O sistema não envia e-mail. Com domínio próprio: configurar SPF, DKIM e DMARC |
| 13 | Misconfiguration em nuvem | Debug ligado, banco público sem senha, segredos no código | `APP_DEBUG=false`, segredos só em variáveis de ambiente, menor privilégio no banco, checklist de deploy |
| 14 | Componentes vulneráveis | Biblioteca desatualizada com falha conhecida | Dependabot + `composer audit` + `npm audit` no CI; versões travadas em `composer.lock`/`package-lock.json` |
| 15 | Buffer overflow | Escrever além da memória reservada (C/C++) | PHP e JavaScript gerenciam memória; limites de tamanho em todos os campos |
| 16 | RCE por deserialização insegura | `unserialize()` de dado do usuário executa código | Nunca usamos `unserialize` em dado externo; só JSON; cookies e sessão assinados e cifrados com a `APP_KEY` |

## 4. LGPD

- Páginas: `/privacidade`, `/termos`, `/cancelamento` (no lugar de "refund policy", já que o pagamento é na clínica), `/cookies`.
- Banner de cookies: só cookies essenciais; a escolha fica registrada no navegador.
- Consentimento no agendamento: checkbox desmarcado e obrigatório; gravado na tabela `consentimento` com a versão do texto e o hash do IP.
- Auditoria de SDKs de terceiros: fontes e imagens servidas pelo próprio site (sem Google Fonts nem Unsplash ao vivo); terceiros usados: Cloudflare Turnstile, Google Calendar (só para admins, só primeiro nome e tipo), Vercel e Aiven.
- Registro de acesso: abrir a ficha de um paciente grava `visualizou` no `log_auditoria`.
- Os textos legais são modelos e devem ser revisados pela clínica.
