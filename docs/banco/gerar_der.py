"""Gera docs/banco/der-prodente.drawio (notação pé de galinha) a partir das definições abaixo."""
import sys
from xml.sax.saxutils import escape

saida = sys.argv[1]

VERDE = ("#E1F4EA", "#1BB177")   # tabelas da disciplina
AZUL = ("#E7EEFC", "#2B5FD0")    # tabelas novas do sistema web
CINZA = ("#F1F3F2", "#8A9690")   # infraestrutura do Laravel

# (id, título, x, y, cor, [(chave, nome, tipo, novo?)])
TABELAS = [
    ("endereco", "endereco", 40, 120, VERDE, [
        ("PK", "Codigo", "INT AUTO_INCREMENT", False), ("", "Rua", "VARCHAR(120) NULL", False), ("", "Numero", "VARCHAR(10) NULL", False),
        ("", "Bairro", "VARCHAR(60)", False), ("", "Cidade", "VARCHAR(80)", False), ("", "UF", "CHAR(2)", False), ("", "CEP", "CHAR(8) NULL", False)]),
    ("paciente", "paciente", 420, 120, VERDE, [
        ("PK", "CPF", "CHAR(11)", False), ("UK", "Uuid", "CHAR(36)", True), ("", "Nome", "VARCHAR(100)", False), ("", "Telefone", "VARCHAR(15) NULL", False),
        ("", "DataNasc", "DATE NULL", False), ("", "InfAdicionais", "TEXT NULL 🔒", False), ("FK", "CodEndereco", "INT NULL", False), ("", "CriadoEm", "DATETIME", True)]),
    ("atendimento", "atendimento", 820, 120, VERDE, [
        ("PK", "Codigo", "INT AUTO_INCREMENT", False), ("", "DataHora", "DATETIME", False), ("FK", "CPFpaciente", "CHAR(11)", False),
        ("FK", "CodTipo", "INT", False), ("FK", "CodUsuario", "INT NULL", False), ("", "Valor", "DECIMAL(10,2) NULL", False),
        ("", "MetodoPagamento", "VARCHAR(20) NULL", False), ("", "Status", "ENUM(Agendado,Concluido,Faltou,Cancelado)", False),
        ("", "Observacoes", "TEXT NULL 🔒", False), ("", "Origem", "ENUM(Site,Clinica)", True), ("", "GoogleEventId", "VARCHAR(255) NULL", True), ("", "CriadoEm", "DATETIME", True)]),
    ("tipo_atendimento", "tipo_atendimento", 1260, 120, VERDE, [
        ("PK", "Codigo", "INT AUTO_INCREMENT", False), ("UK", "NomeTipo", "VARCHAR(60)", False), ("", "Duracao", "INT (múltiplo de 15)", False),
        ("", "Descricao", "VARCHAR(255) NULL", True), ("", "Valor", "DECIMAL(10,2) NULL", True), ("", "Ativo", "BOOLEAN", True)]),
    ("usuario", "usuario", 1260, 420, VERDE, [
        ("PK", "Codigo", "INT AUTO_INCREMENT", False), ("", "Nome", "VARCHAR(100)", False), ("UK", "Login", "VARCHAR(40)", False),
        ("", "Senha", "VARCHAR(255) (hash Argon2id)", False), ("", "Ativo", "BOOLEAN", False), ("", "Perfil", "ENUM(Admin,Recepcao)", True),
        ("UK", "Email", "VARCHAR(120) NULL", True), ("", "TentativasFalhas", "TINYINT", True), ("", "BloqueadoAte", "DATETIME NULL", True), ("", "UltimoLogin", "DATETIME NULL", True)]),
    ("consentimento", "consentimento", 420, 520, AZUL, [
        ("PK", "Codigo", "INT AUTO_INCREMENT", True), ("FK", "CPFpaciente", "CHAR(11)", True), ("", "Tipo", "VARCHAR(30)", True),
        ("", "Versao", "VARCHAR(20)", True), ("", "AceitoEm", "DATETIME", True), ("", "IpHash", "CHAR(64) NULL", True)]),
    ("log_auditoria", "log_auditoria", 820, 600, AZUL, [
        ("PK", "Codigo", "BIGINT AUTO_INCREMENT", True), ("FK", "CodUsuario", "INT NULL", True), ("", "Acao", "VARCHAR(40)", True),
        ("", "Entidade", "VARCHAR(40) NULL", True), ("", "Registro", "VARCHAR(64) NULL", True), ("", "IpHash", "CHAR(64) NULL", True), ("", "Quando", "DATETIME", True)]),
    ("integracao_google", "integracao_google", 1260, 780, AZUL, [
        ("PK,FK", "CodUsuario", "INT", True), ("", "RefreshToken", "TEXT 🔒", True), ("", "CalendarId", "VARCHAR(255)", True),
        ("", "EmailGoogle", "VARCHAR(120) NULL", True), ("", "ConectadoEm", "DATETIME", True)]),
    ("sessions", "sessions (Laravel)", 40, 520, CINZA, [
        ("PK", "id", "VARCHAR(255)", True), ("", "user_id", "INT NULL", True), ("", "ip_address", "VARCHAR(45)", True),
        ("", "user_agent", "TEXT", True), ("", "payload", "LONGTEXT 🔒", True), ("", "last_activity", "INT", True)]),
    ("cache", "cache · cache_locks (Laravel)", 40, 760, CINZA, [
        ("PK", "key", "VARCHAR(255)", True), ("", "value / owner", "MEDIUMTEXT", True), ("", "expiration", "BIGINT", True)]),
]

# (origem_tabela, origem_coluna, destino_tabela, destino_coluna, inicio(lado "um"), fim(lado "muitos"))
RELACOES = [
    ("endereco", "Codigo", "paciente", "CodEndereco", "ERzeroToOne", "ERzeroToMany"),
    ("paciente", "CPF", "atendimento", "CPFpaciente", "ERmandOne", "ERzeroToMany"),
    ("tipo_atendimento", "Codigo", "atendimento", "CodTipo", "ERmandOne", "ERzeroToMany"),
    ("usuario", "Codigo", "atendimento", "CodUsuario", "ERzeroToOne", "ERzeroToMany"),
    ("paciente", "CPF", "consentimento", "CPFpaciente", "ERmandOne", "ERzeroToMany"),
    ("usuario", "Codigo", "log_auditoria", "CodUsuario", "ERzeroToOne", "ERzeroToMany"),
    ("usuario", "Codigo", "integracao_google", "CodUsuario", "ERmandOne", "ERzeroToOne"),
]

W, LINHA, TOPO = 340, 26, 30
cells = []
add = cells.append


def attr(s):
    return escape(s, {'"': "&quot;"})


for tid, titulo, x, y, (fundo, borda), cols in TABELAS:
    h = TOPO + LINHA * len(cols)
    add(f'<mxCell id="{tid}" value="{attr(titulo)}" style="shape=table;startSize={TOPO};container=1;collapsible=0;childLayout=tableLayout;fixedRows=1;rowLines=0;fontStyle=1;align=center;resizeLast=1;fillColor={fundo};strokeColor={borda};fontColor=#0C1713;rounded=1;arcSize=6;" vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{W}" height="{h}" as="geometry"/></mxCell>')
    for i, (chave, nome, tipo, novo) in enumerate(cols):
        rid = f"{tid}.{nome.split(' ')[0]}"
        bold = "fontStyle=5;" if "PK" in chave else ("fontStyle=4;" if "FK" in chave else "")
        cor = "fontColor=#2B5FD0;" if novo and borda != CINZA[1] and borda != AZUL[1] else ""
        add(f'<mxCell id="{rid}" value="" style="shape=tableRow;horizontal=0;startSize=0;swimlaneHead=0;swimlaneBody=0;fillColor=#FFFFFF;collapsible=0;dropTarget=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;top=0;left=0;right=0;bottom={1 if i == len(cols) - 1 else 0};strokeColor={borda};" vertex="1" parent="{tid}"><mxGeometry y="{TOPO + i * LINHA}" width="{W}" height="{LINHA}" as="geometry"/></mxCell>')
        add(f'<mxCell id="{rid}.k" value="{attr(chave)}" style="shape=partialRectangle;connectable=0;fillColor=none;top=0;left=0;bottom=0;right=0;fontStyle=1;overflow=hidden;fontSize=11;fontColor=#08784D;" vertex="1" parent="{rid}"><mxGeometry width="46" height="{LINHA}" as="geometry"><mxRectangle width="46" height="{LINHA}" as="alternateBounds"/></mxGeometry></mxCell>')
        rotulo = f"{nome}  <font color=\"#73837C\">{tipo}</font>"
        add(f'<mxCell id="{rid}.n" value="{attr(rotulo)}" style="shape=partialRectangle;connectable=0;fillColor=none;top=0;left=0;bottom=0;right=0;align=left;spacingLeft=6;overflow=hidden;html=1;fontSize=11;{bold}{cor}" vertex="1" parent="{rid}"><mxGeometry x="46" width="{W - 46}" height="{LINHA}" as="geometry"><mxRectangle width="{W - 46}" height="{LINHA}" as="alternateBounds"/></mxGeometry></mxCell>')

for n, (ot, oc, dt, dc, ini, fim) in enumerate(RELACOES):
    add(f'<mxCell id="rel{n}" style="edgeStyle=entityRelationEdgeStyle;fontSize=12;html=1;startArrow={ini};endArrow={fim};startFill=0;endFill=0;strokeColor=#42524B;rounded=0;" edge="1" parent="1" source="{ot}.{oc}" target="{dt}.{dc}"><mxGeometry relative="1" as="geometry"/></mxCell>')

titulo = "<b style=\"font-size:20px\">Prodente · Diagrama Entidade-Relacionamento (modelo lógico, MySQL)</b><br>Notação pé de galinha · PK = chave primária, FK = chave estrangeira, UK = única · 🔒 = guardado criptografado pelo Laravel (AES-256)"
add(f'<mxCell id="titulo" value="{attr(titulo)}" style="text;html=1;align=left;verticalAlign=top;fontColor=#0C1713;" vertex="1" parent="1"><mxGeometry x="40" y="20" width="1300" height="70" as="geometry"/></mxCell>')
leg = [("#E1F4EA", "#1BB177", "Tabelas do trabalho de Banco de Dados (campos em azul = acréscimos para a web)"),
       ("#E7EEFC", "#2B5FD0", "Tabelas novas do sistema web (integração Google, LGPD, auditoria)"),
       ("#F1F3F2", "#8A9690", "Infraestrutura do Laravel (sessão de login e cache/limite de requisições)")]
for i, (f, b, t) in enumerate(leg):
    add(f'<mxCell id="leg{i}" value="" style="rounded=1;fillColor={f};strokeColor={b};" vertex="1" parent="1"><mxGeometry x="420" y="{850 + i * 34}" width="22" height="22" as="geometry"/></mxCell>')
    add(f'<mxCell id="legt{i}" value="{attr(t)}" style="text;html=1;align=left;verticalAlign=middle;fontSize=12;fontColor=#42524B;" vertex="1" parent="1"><mxGeometry x="452" y="{846 + i * 34}" width="380" height="30" as="geometry"/></mxCell>')
regras = ("<b>Regras no banco</b><br>• procedure <i>valida_atendimento</i>: início múltiplo de 15 min, expediente seg–sex 08:00–12:00 e 13:30–18:00, sáb 08:00–12:00, sem sobreposição<br>"
          "• triggers <i>tg_atendimento_bi/bu</i> chamam a procedure · <i>tg_paciente_bi/bu</i>: nascimento não pode ser futuro<br>"
          "• CHECKs: CPF 11 dígitos, telefone 10–11, UF, CEP, duração múltipla de 15, valor ≥ 0, valor e método juntos<br>"
          "• view <i>vw_agenda</i>: agenda com fim do atendimento e pagamento pendente")
add(f'<mxCell id="regras" value="{attr(regras)}" style="text;html=1;align=left;verticalAlign=top;fontSize=12;fontColor=#42524B;rounded=1;fillColor=#FFFFFF;strokeColor=#DCE5E0;spacing=10;whiteSpace=wrap;" vertex="1" parent="1"><mxGeometry x="420" y="960" width="760" height="110" as="geometry"/></mxCell>')

xml = ('<mxfile host="app.diagrams.net"><diagram id="der" name="DER Prodente"><mxGraphModel dx="1600" dy="1000" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1700" pageHeight="1100" math="0" shadow="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>'
       + "".join(cells) + "</root></mxGraphModel></diagram></mxfile>")
with open(saida, "w", encoding="utf-8") as f:
    f.write(xml)
print("ok", len(cells), "celulas")

