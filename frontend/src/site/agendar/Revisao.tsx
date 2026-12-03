import { Link } from 'react-router';
import type { Tipo } from '../../lib/types';
import { MESES3, dataBR, dataLonga, idade, mascaraCep, mascaraCpf, mascaraTelefone, parseYmd } from '../../lib/format';
import { DENTISTA } from '../components/constantes';
import { paraHm, paraMin, type Dados } from './schema';

/*
 * Passo 4: revisão dos dados antes de confirmar.
 * Tudo que aparece aqui é texto do próprio visitante renderizado pelo React,
 * que escapa HTML automaticamente (sem dangerouslySetInnerHTML → sem XSS).
 */
export function Revisao({ dados, tipo, data, hora }: { dados: Dados; tipo: Tipo; data: string; hora: string }) {
    const d = parseYmd(data);
    const anos = idade(dados.dataNasc || null);
    const endereco = [
        dados.rua ? `${dados.rua}, ${dados.numero || 's/n'}` : dados.numero,
        dados.bairro,
        `${dados.cidade} – ${dados.uf}`,
        dados.cep ? mascaraCep(dados.cep) : '',
    ].filter(Boolean).join(' · ');

    const itens: [string, string, boolean?][] = [
        ['Paciente', dados.nome],
        ['CPF', mascaraCpf(dados.cpf), true],
        ['Telefone', mascaraTelefone(dados.telefone), true],
        ['Nascimento', dados.dataNasc ? `${dataBR(dados.dataNasc)}${anos != null ? ` · ${anos} anos` : ''}` : 'Não informado'],
        ['Endereço', endereco],
        ['Profissional', DENTISTA],
    ];

    return (
        <div className="overflow-hidden rounded-panel bg-surface shadow-[inset_0_0_0_1px_var(--c-line)]">
            <div className="flex flex-wrap items-center gap-[18px] bg-[linear-gradient(135deg,var(--c-brand-soft),transparent)] p-6">
                <div className="w-[72px] shrink-0 overflow-hidden rounded-card bg-surface text-center shadow-soft" aria-hidden="true">
                    <small className="block bg-btn py-1 text-[11px] font-semibold uppercase tracking-[.12em] text-on-btn">{MESES3[d.getMonth()]}</small>
                    <b className="block pb-2 pt-1.5 text-[30px] font-semibold tracking-[-.03em]">{d.getDate()}</b>
                </div>
                <div>
                    <div className="text-xl font-semibold tracking-[-.02em]">{tipo.nome}</div>
                    <div className="text-muted first-letter:uppercase">
                        {dataLonga(data)} · <span className="font-mono">{hora} – {paraHm(paraMin(hora) + tipo.duracao)}</span> · {tipo.duracao} min
                    </div>
                </div>
            </div>
            <dl className="grid sm:grid-cols-2">
                {itens.map(([dt, dd, mono], k) => (
                    <div key={dt} className={`min-w-0 border-t border-line px-6 py-4 ${k % 2 === 0 ? 'sm:border-r' : ''}`}>
                        <dt className="text-xs text-muted">{dt}</dt>
                        <dd className={`mt-0.5 font-[550] [overflow-wrap:anywhere] ${mono ? 'font-mono' : ''}`}>{dd}</dd>
                    </div>
                ))}
            </dl>
            <p className="border-t border-line px-6 py-3.5 text-[13px] text-muted">
                Precisa cancelar ou remarcar? Veja a <Link to="/cancelamento" target="_blank" className="font-[550] text-brand-ink underline underline-offset-[3px]">Política de Cancelamento</Link>.
            </p>
        </div>
    );
}
