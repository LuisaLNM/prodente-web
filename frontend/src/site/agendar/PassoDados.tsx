import type { UseFormReturn } from 'react-hook-form';
import { ShieldCheck } from 'lucide-react';
import { mascaraCep, mascaraCpf, mascaraTelefone, ymd } from '../../lib/format';
import { UFS } from '../components/constantes';
import { useCidades } from '../components/dados';
import { Campo, CidadeCombo, aria, classeInput } from './Campos';
import type { CampoDados, Dados } from './schema';

/*
 * Passo 1: dados do paciente.
 * IMPORTANTE (segurança/LGPD): não consultamos o CPF no servidor para "preencher o resto".
 * Se o site dissesse "você já é paciente", qualquer pessoa descobriria quem frequenta a
 * clínica só digitando CPFs (enumeração). O servidor trata isso sozinho e responde igual.
 */
export function PassoDados({ form }: { form: UseFormReturn<Dados> }) {
    const { register, formState: { errors, isSubmitted }, setValue, watch, trigger } = form;
    const cidades = useCidades();
    const uf = watch('uf');
    const cidade = watch('cidade');
    const listaUf = cidades.data?.[uf];

    // Máscara: reescreve o valor formatado a cada tecla (só visual; o envio manda só os dígitos).
    const comMascara = (campo: CampoDados, mascara: (s: string) => string) =>
        register(campo, {
            onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
                setValue(campo, mascara(e.target.value), { shouldValidate: isSubmitted }),
        });

    const e = (c: CampoDados) => errors[c]?.message;

    return (
        <>
            <div className="mb-5 flex items-start gap-3 rounded-[14px] bg-brand-soft px-4 py-3.5 text-sm">
                <ShieldCheck className="mt-0.5 size-[18px] shrink-0 text-brand-ink" aria-hidden="true" />
                <p>
                    Seus dados vão por conexão segura e só a equipe da clínica tem acesso. Se você já é paciente, use o mesmo CPF:
                    a recepção confere o seu cadastro.
                </p>
            </div>
            <div className="grid grid-cols-6 gap-4">
                <Campo id="f-nome" rotulo="Nome completo" erro={e('nome')} className="col-span-6">
                    <input {...aria('f-nome', e('nome'))} {...register('nome')} className={classeInput(!!e('nome'))} autoComplete="name" />
                </Campo>
                <Campo id="f-cpf" rotulo="CPF" erro={e('cpf')} className="col-span-6 sm:col-span-3">
                    <input
                        {...aria('f-cpf', e('cpf'))}
                        {...comMascara('cpf', mascaraCpf)}
                        className={classeInput(!!e('cpf'))}
                        inputMode="numeric"
                        placeholder="000.000.000-00"
                        autoComplete="off"
                    />
                </Campo>
                <Campo id="f-tel" rotulo="Telefone / WhatsApp" erro={e('telefone')} className="col-span-6 sm:col-span-3">
                    <input
                        {...aria('f-tel', e('telefone'))}
                        {...comMascara('telefone', mascaraTelefone)}
                        className={classeInput(!!e('telefone'))}
                        inputMode="tel"
                        type="tel"
                        placeholder="(38) 9 0000-0000"
                        autoComplete="tel-national"
                    />
                </Campo>
                <Campo id="f-nasc" rotulo="Data de nascimento" opcional erro={e('dataNasc')} className="col-span-6 sm:col-span-3">
                    <input {...aria('f-nasc', e('dataNasc'))} {...register('dataNasc')} type="date" max={ymd(new Date())} min="1900-01-02" className={classeInput(!!e('dataNasc'))} autoComplete="bday" />
                </Campo>

                <p className="col-span-6 mt-3 border-t border-line pt-5 text-[13px] font-semibold uppercase tracking-[.08em] text-muted">Endereço</p>

                <Campo id="f-cep" rotulo="CEP" opcional erro={e('cep')} className="col-span-6 sm:col-span-2">
                    <input {...aria('f-cep', e('cep'))} {...comMascara('cep', mascaraCep)} className={classeInput(!!e('cep'))} inputMode="numeric" placeholder="39480-000" autoComplete="postal-code" />
                </Campo>
                <Campo id="f-uf" rotulo="Estado" erro={e('uf')} className="col-span-6 sm:col-span-2">
                    <select
                        {...aria('f-uf', e('uf'))}
                        {...register('uf', { onChange: () => setValue('cidade', '') })}
                        className={classeInput(!!e('uf'))}
                        autoComplete="address-level1"
                    >
                        {UFS.map(([sg, nome]) => <option key={sg} value={sg}>{nome} ({sg})</option>)}
                    </select>
                </Campo>
                <Campo
                    id="f-cidade"
                    rotulo="Cidade"
                    erro={e('cidade')}
                    className="col-span-6 sm:col-span-2"
                    dica={listaUf ? `${listaUf.length} cidades em ${uf}` : cidades.isError ? 'Digite o nome da cidade.' : 'Carregando cidades…'}
                >
                    <CidadeCombo
                        id="f-cidade"
                        valor={cidade}
                        uf={uf}
                        cidades={listaUf}
                        erro={e('cidade')}
                        onChange={(v) => setValue('cidade', v, { shouldValidate: isSubmitted })}
                        onBlur={() => { if (isSubmitted) trigger('cidade'); }}
                    />
                </Campo>
                <Campo id="f-rua" rotulo="Rua" opcional erro={e('rua')} className="col-span-6 sm:col-span-4">
                    <input {...aria('f-rua', e('rua'))} {...register('rua')} className={classeInput(!!e('rua'))} autoComplete="address-line1" />
                </Campo>
                <Campo id="f-numero" rotulo="Número" opcional erro={e('numero')} className="col-span-6 sm:col-span-2">
                    <input {...aria('f-numero', e('numero'))} {...register('numero')} className={classeInput(!!e('numero'))} placeholder="s/n" />
                </Campo>
                <Campo id="f-bairro" rotulo="Bairro" erro={e('bairro')} className="col-span-6">
                    <input {...aria('f-bairro', e('bairro'))} {...register('bairro')} className={classeInput(!!e('bairro'))} autoComplete="address-level3" />
                </Campo>
            </div>
        </>
    );
}
