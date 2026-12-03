import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { CEP_CLINICA, DENTISTA, TELEFONE } from '../components/constantes';

/*
 * Textos dos documentos legais (LGPD – Lei 13.709/2018, CDC – Lei 8.078/1990).
 * Escritos em JSX comum (nada de HTML vindo de fora / dangerouslySetInnerHTML),
 * então não existe risco de injeção de script (XSS) por aqui.
 * São um MODELO: a clínica deve revisar com um profissional do direito antes de publicar.
 */

export type DocId = 'privacidade' | 'termos' | 'cancelamento' | 'cookies';
export type Secao = { id: string; titulo: string; corpo: ReactNode };
export type Documento = { titulo: string; resumo: string; secoes: Secao[] };

export const VERSAO = 'Versão 2026-12 · atualizado em dezembro de 2026';

const L = ({ to, children }: { to: string; children: ReactNode }) => (
    <Link to={to} className="font-[550] text-brand-ink underline decoration-1 underline-offset-[3px]">{children}</Link>
);
const Lista = ({ itens }: { itens: ReactNode[] }) => (
    <ul className="my-3 grid list-disc gap-1.5 pl-5 marker:text-brand">
        {itens.map((x, k) => <li key={k}>{x}</li>)}
    </ul>
);

const CONTROLADOR = 'Prodente Clínica Odontológica';

const privacidade: Documento = {
    titulo: 'Política de Privacidade',
    resumo:
        'Como a Prodente coleta, usa, guarda e protege os seus dados pessoais quando você agenda pelo site ou é atendido na clínica, conforme a Lei Geral de Proteção de Dados (LGPD).',
    secoes: [
        {
            id: 'controlador',
            titulo: '1. Quem é o controlador dos dados',
            corpo: (
                <>
                    <p>
                        O controlador — quem decide como os seus dados são tratados — é a <b>{CONTROLADOR}</b>, sob responsabilidade do
                        cirurgião-dentista <b>{DENTISTA}</b>, com sede em Januária – MG, CEP {CEP_CLINICA}, telefone{' '}
                        <span className="font-mono">{TELEFONE}</span>.
                    </p>
                    <p>
                        <b>Encarregado pelo tratamento de dados (DPO):</b> [nome do encarregado a ser definido pela clínica] — contato:
                        [e-mail do encarregado] ou pelo telefone <span className="font-mono">{TELEFONE}</span>.
                    </p>
                </>
            ),
        },
        {
            id: 'dados',
            titulo: '2. Quais dados coletamos',
            corpo: (
                <>
                    <p><b>Dados de identificação e contato</b> (informados por você no agendamento ou na recepção):</p>
                    <Lista itens={['Nome completo', 'CPF', 'Telefone', 'Data de nascimento (opcional no site)', 'Endereço: rua, número, bairro, cidade, UF e CEP']} />
                    <p>
                        <b>Dados de saúde</b>: informações clínicas, anotações do atendimento, procedimentos realizados e o histórico de
                        consultas. São <b>dados pessoais sensíveis</b> (art. 5º, II, da LGPD) e recebem proteção reforçada. Eles são
                        registrados apenas na clínica, pela equipe, e não são coletados pelo formulário do site.
                    </p>
                    <p>
                        <b>Dados técnicos</b>: o endereço IP de quem agenda é guardado apenas em forma de <i>hash</i> (um código
                        irreversível), para segurança e prova do consentimento; e cookies essenciais ao funcionamento do site (veja a{' '}
                        <L to="/cookies">Política de Cookies</L>).
                    </p>
                    <p>Não usamos ferramentas de publicidade, nem de análise de audiência, nem redes sociais embutidas.</p>
                </>
            ),
        },
        {
            id: 'finalidades',
            titulo: '3. Para que usamos os dados',
            corpo: (
                <Lista
                    itens={[
                        'Agendar, confirmar, remarcar e cancelar consultas;',
                        'Identificar você com segurança (o CPF evita cadastros duplicados e confusão entre pacientes);',
                        'Entrar em contato sobre o seu atendimento (por exemplo, confirmação na véspera);',
                        'Manter o prontuário odontológico e o histórico de tratamentos;',
                        'Cumprir obrigações legais, regulatórias e fiscais;',
                        'Proteger o site contra robôs, fraudes e acessos indevidos.',
                    ]}
                />
            ),
        },
        {
            id: 'bases',
            titulo: '4. Bases legais',
            corpo: (
                <>
                    <p>Tratamos seus dados com fundamento nas seguintes hipóteses da LGPD:</p>
                    <Lista
                        itens={[
                            <><b>Execução de contrato ou de procedimentos preliminares</b> a pedido do titular (art. 7º, V): marcar e realizar a sua consulta;</>,
                            <><b>Cumprimento de obrigação legal ou regulatória</b> (art. 7º, II): guarda do prontuário e documentos fiscais;</>,
                            <><b>Tutela da saúde</b>, em procedimento realizado por profissional de saúde (art. 11, II, “f”): dados clínicos e anotações do atendimento;</>,
                            <><b>Consentimento</b> (art. 7º, I): no agendamento online, você marca a caixa aceitando esta Política e os Termos de Uso. Registramos a data, a versão do documento e o IP em forma de hash.</>,
                        ]}
                    />
                </>
            ),
        },
        {
            id: 'compartilhamento',
            titulo: '5. Com quem compartilhamos',
            corpo: (
                <>
                    <p>
                        Não vendemos nem cedemos seus dados. Eles são acessados apenas pela equipe da clínica e por <b>operadores</b> que
                        prestam serviços de tecnologia, sob contrato e apenas para essas finalidades:
                    </p>
                    <Lista
                        itens={[
                            <><b>Vercel</b> — hospedagem do site e do sistema;</>,
                            <><b>Aiven</b> — banco de dados gerenciado onde ficam os cadastros e atendimentos;</>,
                            <><b>Cloudflare Turnstile</b> — verificação contra robôs no formulário de agendamento;</>,
                            <><b>Google Calendar</b> — agenda interna do dentista; recebe <b>somente o primeiro nome</b> do paciente e o <b>tipo de atendimento</b>, sem CPF, telefone ou dados de saúde.</>,
                        ]}
                    />
                    <p>Também podemos compartilhar dados quando a lei exigir ou por ordem de autoridade competente.</p>
                </>
            ),
        },
        {
            id: 'internacional',
            titulo: '6. Transferência internacional',
            corpo: (
                <p>
                    Alguns operadores mantêm servidores fora do Brasil. Essas transferências seguem o art. 33 da LGPD, com fornecedores
                    que adotam cláusulas contratuais e garantias de proteção de dados compatíveis com a lei brasileira.
                </p>
            ),
        },
        {
            id: 'seguranca',
            titulo: '7. Como protegemos os dados',
            corpo: (
                <Lista
                    itens={[
                        'Conexão sempre criptografada (HTTPS);',
                        'Dados de saúde gravados criptografados no banco de dados;',
                        'Senhas da equipe guardadas apenas como hash, nunca em texto;',
                        'Controle de acesso por perfil: cada pessoa da equipe vê só o necessário;',
                        'Registros de auditoria de quem acessou ou alterou informações;',
                        'Proteção contra robôs e limite de tentativas no agendamento e no login.',
                    ]}
                />
            ),
        },
        {
            id: 'retencao',
            titulo: '8. Por quanto tempo guardamos',
            corpo: (
                <p>
                    O <b>prontuário odontológico</b> é guardado pelo prazo exigido pela legislação e pelas normas do Conselho Federal de
                    Odontologia (CFO). Os <b>demais dados</b> são mantidos enquanto forem necessários para as finalidades acima ou para
                    cumprir obrigações legais; depois disso, são eliminados ou anonimizados.
                </p>
            ),
        },
        {
            id: 'direitos',
            titulo: '9. Seus direitos',
            corpo: (
                <>
                    <p>Pelo art. 18 da LGPD, você pode pedir a qualquer momento:</p>
                    <Lista
                        itens={[
                            'Confirmação de que tratamos seus dados e acesso a eles;',
                            'Correção de dados incompletos, inexatos ou desatualizados;',
                            'Anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade;',
                            'Portabilidade dos dados a outro fornecedor;',
                            'Informação sobre com quem compartilhamos seus dados;',
                            'Revogação do consentimento (sem afetar o que já foi feito antes) e eliminação dos dados tratados com base nele, ressalvadas as hipóteses legais de guarda;',
                            'Revisão de decisões tomadas unicamente com base em tratamento automatizado.',
                        ]}
                    />
                    <p>
                        <b>Como exercer:</b> ligue para <span className="font-mono">{TELEFONE}</span>, fale com a recepção ou contate o
                        encarregado. Por segurança, confirmaremos sua identidade antes de atender o pedido, e responderemos nos prazos da
                        lei. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
                    </p>
                </>
            ),
        },
        {
            id: 'cookies',
            titulo: '10. Cookies',
            corpo: <p>Usamos apenas cookies essenciais. Os detalhes estão na <L to="/cookies">Política de Cookies</L>.</p>,
        },
        {
            id: 'alteracoes',
            titulo: '11. Alterações desta política',
            corpo: (
                <p>
                    Esta política pode ser atualizada. A versão e a data ficam no topo da página; mudanças relevantes serão informadas no
                    site e, quando necessário, pediremos novo consentimento.
                </p>
            ),
        },
    ],
};

const termos: Documento = {
    titulo: 'Termos de Uso',
    resumo: 'Regras para usar o site e o agendamento online da Prodente.',
    secoes: [
        {
            id: 'aceite',
            titulo: '1. Aceite',
            corpo: (
                <p>
                    Ao agendar pelo site você declara ter lido e aceitado estes Termos e a <L to="/privacidade">Política de
                    Privacidade</L>. Se não concordar, agende pelo telefone <span className="font-mono">{TELEFONE}</span>.
                </p>
            ),
        },
        {
            id: 'agendamento',
            titulo: '2. Agendamento online',
            corpo: (
                <>
                    <p>
                        O agendamento online permite reservar um horário na agenda do {DENTISTA}. O calendário mostra apenas horários em
                        que o atendimento inteiro cabe, considerando a duração de cada tipo de procedimento.
                    </p>
                    <p>
                        O horário fica reservado com a <b>duração do procedimento escolhido</b>. Se no dia for necessário outro
                        procedimento, ele poderá ser remarcado conforme a disponibilidade.
                    </p>
                    <p>Você recebe um número de protocolo ao concluir. A clínica pode entrar em contato para confirmar.</p>
                </>
            ),
        },
        {
            id: 'informacoes',
            titulo: '3. Informações verdadeiras',
            corpo: (
                <p>
                    Você se compromete a informar dados verdadeiros, completos e seus (ou do paciente que representa legalmente). Agendar
                    em nome de outra pessoa sem autorização, ou com dados falsos, é proibido e pode levar ao cancelamento do horário.
                </p>
            ),
        },
        {
            id: 'comparecimento',
            titulo: '4. Comparecimento',
            corpo: (
                <p>
                    Chegue com cerca de 10 minutos de antecedência, com documento de identificação. Atrasos, faltas e cancelamentos seguem
                    a <L to="/cancelamento">Política de Cancelamento e Remarcação</L>.
                </p>
            ),
        },
        {
            id: 'uso-indevido',
            titulo: '5. Uso indevido e robôs',
            corpo: (
                <p>
                    É proibido usar robôs, scripts ou qualquer meio automatizado para agendar, consultar horários em massa ou sobrecarregar
                    o site, bem como tentar acessar áreas restritas. O site usa verificação anti-robô e limites de tentativas, e pode
                    bloquear acessos suspeitos.
                </p>
            ),
        },
        {
            id: 'responsabilidade',
            titulo: '6. Responsabilidade',
            corpo: (
                <p>
                    Trabalhamos para manter o site disponível e correto, mas ele pode passar por manutenções ou falhas temporárias. As
                    informações do site têm caráter informativo e não substituem a avaliação clínica presencial. Em caso de urgência
                    fora do horário de atendimento, procure um serviço de pronto-atendimento.
                </p>
            ),
        },
        {
            id: 'propriedade',
            titulo: '7. Propriedade intelectual',
            corpo: (
                <p>
                    A marca Prodente, o logotipo, os textos e o layout do site pertencem à clínica e não podem ser copiados sem
                    autorização. As fotografias são ilustrativas, obtidas no Unsplash conforme a respectiva licença.
                </p>
            ),
        },
        {
            id: 'foro',
            titulo: '8. Lei aplicável e foro',
            corpo: (
                <p>
                    Estes Termos seguem as leis brasileiras. Fica eleito o foro da comarca de Januária – MG, ressalvado o direito do
                    consumidor de propor ação no foro do seu domicílio (Código de Defesa do Consumidor).
                </p>
            ),
        },
    ],
};

const cancelamento: Documento = {
    titulo: 'Política de Cancelamento e Remarcação',
    resumo:
        'Como cancelar ou remarcar uma consulta, o que acontece em caso de falta ou atraso, e como funcionam pagamentos — que são feitos sempre na clínica, nunca pelo site.',
    secoes: [
        {
            id: 'sem-pagamento-online',
            titulo: '1. Não há cobrança online',
            corpo: (
                <p>
                    O agendamento pelo site é <b>gratuito</b> e não pede cartão ou qualquer pagamento. Os valores são combinados e pagos
                    na clínica, após a avaliação. Por isso não existe “reembolso online”: esta política trata de cancelamentos,
                    remarcações e eventuais devoluções de valores pagos na clínica.
                </p>
            ),
        },
        {
            id: 'cancelar',
            titulo: '2. Como cancelar ou remarcar',
            corpo: (
                <p>
                    Ligue para <span className="font-mono">{TELEFONE}</span> com pelo menos <b>24 horas de antecedência</b>, informando
                    seu nome e o protocolo do agendamento. Assim o horário é liberado para outro paciente. Remarcações dependem da
                    disponibilidade da agenda.
                </p>
            ),
        },
        {
            id: 'faltas',
            titulo: '3. Faltas',
            corpo: (
                <p>
                    A falta sem aviso prévio fica registrada no seu histórico. Após faltas repetidas, a clínica pode pedir confirmação por
                    telefone antes de aceitar novos agendamentos online.
                </p>
            ),
        },
        {
            id: 'atrasos',
            titulo: '4. Atrasos',
            corpo: (
                <p>
                    Há <b>tolerância de 15 minutos</b>. Depois disso, o atendimento pode ser reduzido ou remarcado, para não atrasar os
                    pacientes seguintes — cada horário é reservado com a duração exata do procedimento.
                </p>
            ),
        },
        {
            id: 'clinica-cancela',
            titulo: '5. Quando a clínica precisa remarcar',
            corpo: (
                <p>
                    Em caso de imprevisto (por exemplo, doença do profissional ou falta de energia), a clínica avisará pelo telefone
                    informado e oferecerá um novo horário, sem custo.
                </p>
            ),
        },
        {
            id: 'pagamentos',
            titulo: '6. Pagamentos e devoluções',
            corpo: (
                <p>
                    Pagamentos são feitos na clínica por Pix, cartão de débito, crédito ou dinheiro. Se um tratamento pago antecipadamente
                    não for realizado, a devolução do valor correspondente seguirá o Código de Defesa do Consumidor (Lei 8.078/1990), pelo
                    mesmo meio de pagamento sempre que possível, descontados apenas os procedimentos já executados.
                </p>
            ),
        },
    ],
};

const cookies: Documento = {
    titulo: 'Política de Cookies',
    resumo: 'Quais cookies e armazenamentos locais o site da Prodente usa, para quê e por quanto tempo.',
    secoes: [
        {
            id: 'o-que-sao',
            titulo: '1. O que são cookies',
            corpo: (
                <p>
                    Cookies são pequenos arquivos que o site guarda no seu navegador para lembrar informações entre uma página e outra. O
                    localStorage é um espaço parecido, que fica só no seu navegador e não é enviado ao servidor.
                </p>
            ),
        },
        {
            id: 'quais',
            titulo: '2. O que usamos',
            corpo: <TabelaCookies />,
        },
        {
            id: 'nao-usamos',
            titulo: '3. O que não usamos',
            corpo: (
                <p>
                    <b>Não usamos cookies de publicidade, de análise de audiência nem de redes sociais.</b> Fontes e imagens são servidas
                    pelo nosso próprio servidor (não usamos Google Fonts nem bancos de imagens externos), então seu IP não é enviado a
                    terceiros só por visitar o site.
                </p>
            ),
        },
        {
            id: 'controle',
            titulo: '4. Como controlar',
            corpo: (
                <p>
                    Como todos são essenciais, não há opções para desligar no aviso. Você pode apagar ou bloquear cookies nas
                    configurações do navegador; nesse caso, o agendamento online e o acesso da equipe podem deixar de funcionar.
                </p>
            ),
        },
        {
            id: 'mais',
            titulo: '5. Mais informações',
            corpo: <p>Veja também a <L to="/privacidade">Política de Privacidade</L>.</p>,
        },
    ],
};

const COOKIES = [
    { nome: 'prodente-session', tipo: 'Cookie (HttpOnly)', finalidade: 'Sessão de login da equipe e proteção do formulário', categoria: 'Essencial', duracao: 'Expira após 2 h de inatividade' },
    { nome: 'XSRF-TOKEN', tipo: 'Cookie', finalidade: 'Proteção contra ataques CSRF (envio de formulários em seu nome por outros sites)', categoria: 'Essencial', duracao: 'Sessão' },
    { nome: 'prodente-cookies', tipo: 'localStorage', finalidade: 'Lembra que você já viu o aviso de cookies', categoria: 'Essencial', duracao: '12 meses' },
    { nome: 'Cloudflare Turnstile', tipo: 'Cookies técnicos de terceiro', finalidade: 'Pode definir cookies próprios para detectar robôs', categoria: 'Essencial (durante o agendamento)', duracao: 'Definida pela Cloudflare' },
];

function TabelaCookies() {
    return (
        <div className="my-3 overflow-x-auto rounded-card shadow-[inset_0_0_0_1px_var(--c-line)]">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <caption className="sr-only">Cookies e armazenamentos usados pelo site</caption>
                <thead className="bg-surface-2 text-xs uppercase tracking-wider text-muted">
                    <tr>
                        {['Nome', 'Tipo', 'Finalidade', 'Categoria', 'Duração'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {COOKIES.map((c) => (
                        <tr key={c.nome} className="border-t border-line align-top">
                            <th scope="row" className="px-4 py-3 font-mono text-[13px] font-medium">{c.nome}</th>
                            <td className="px-4 py-3 text-ink-2">{c.tipo}</td>
                            <td className="px-4 py-3 text-ink-2">{c.finalidade}</td>
                            <td className="px-4 py-3"><span className="rounded-full bg-ok-soft px-2 py-0.5 text-xs font-semibold text-ok">{c.categoria}</span></td>
                            <td className="px-4 py-3 text-ink-2">{c.duracao}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export const DOCUMENTOS: Record<DocId, Documento> = { privacidade, termos, cancelamento, cookies };
