import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api } from '../../lib/api';
import { cpfValido, mascaraCep, mascaraCpf, mascaraTelefone, soDigitos, ymd } from '../../lib/format';
import type { Paciente } from '../../lib/types';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Dialog';
import { Field, Input, Select, Textarea } from '../ui/Form';
import { useToast } from '../ui/Toast';
import { aplicarErrosServidor } from '../util';

export const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

/*
 * Formulário de paciente (inserir e editar).
 * zod = validação rápida no navegador (só para ajudar quem digita).
 * A validação que vale é a do servidor: se ele responder 422, os erros aparecem nos campos.
 */
const digitosOk = (n: number[]) => (v: string) => {
    const d = soDigitos(v);
    return d === '' || n.includes(d.length);
};

function criarSchema(criando: boolean) {
    return z.object({
        cpf: criando ? z.string().refine(cpfValido, 'CPF inválido.') : z.string(),
        nome: z
            .string()
            .trim()
            .min(3, 'Informe o nome completo.')
            .max(100, 'Máximo de 100 caracteres.')
            .regex(/^[\p{L}\s'.-]+$/u, 'O nome deve conter apenas letras.'),
        telefone: z.string().refine(digitosOk([10, 11]), 'Telefone com DDD (10 ou 11 dígitos).'),
        dataNasc: z.string().refine((v) => !v || v <= ymd(new Date()), 'A data de nascimento não pode ser futura.'),
        infAdicionais: z.string().max(2000, 'Máximo de 2000 caracteres.'),
        endereco: z.object({
            cep: z.string().refine(digitosOk([8]), 'CEP com 8 dígitos.'),
            rua: z.string().max(120),
            numero: z.string().max(10, 'Máximo de 10 caracteres.'),
            bairro: z.string().trim().min(1, 'Informe o bairro.').max(60),
            cidade: z.string().trim().min(1, 'Informe a cidade.').max(80),
            uf: z.string().length(2, 'Escolha a UF.'),
        }),
    });
}
type Dados = z.infer<ReturnType<typeof criarSchema>>;

const CAMPOS = ['cpf', 'nome', 'telefone', 'dataNasc', 'infAdicionais', 'endereco.cep', 'endereco.rua', 'endereco.numero', 'endereco.bairro', 'endereco.cidade', 'endereco.uf'] as const;

export function PacienteForm({ paciente, onSalvo, onCancelar }: { paciente?: Paciente; onSalvo: (p: Paciente) => void; onCancelar: () => void }) {
    const criando = !paciente;
    const qc = useQueryClient();
    const toast = useToast();
    const [erroGeral, setErroGeral] = useState<string | null>(null);

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors },
    } = useForm<Dados>({
        resolver: zodResolver(criarSchema(criando)),
        defaultValues: {
            cpf: paciente ? mascaraCpf(paciente.cpf) : '',
            nome: paciente?.nome ?? '',
            telefone: paciente?.telefone ? mascaraTelefone(paciente.telefone) : '',
            dataNasc: paciente?.dataNasc ?? '',
            infAdicionais: paciente?.infAdicionais ?? '',
            endereco: {
                cep: paciente?.endereco?.cep ? mascaraCep(paciente.endereco.cep) : '',
                rua: paciente?.endereco?.rua ?? '',
                numero: paciente?.endereco?.numero ?? '',
                bairro: paciente?.endereco?.bairro ?? '',
                // Paciente novo: começa com a cidade da clínica (Januária – MG), como no site.
                cidade: paciente?.endereco?.cidade ?? (paciente ? '' : 'Januária'),
                uf: paciente?.endereco?.uf ?? 'MG',
            },
        },
    });

    // AJAX: POST /api/pacientes (novo) ou PUT /api/pacientes/{uuid} (editar — sem CPF, que não muda)
    const salvar = useMutation({
        mutationFn: async (d: Dados) => {
            const corpo = {
                ...(criando ? { cpf: soDigitos(d.cpf) } : {}),
                nome: d.nome.trim(),
                telefone: soDigitos(d.telefone) || null,
                dataNasc: d.dataNasc || null,
                infAdicionais: d.infAdicionais.trim() || null,
                endereco: {
                    cep: soDigitos(d.endereco.cep) || null,
                    rua: d.endereco.rua.trim() || null,
                    numero: d.endereco.numero.trim() || null,
                    bairro: d.endereco.bairro.trim(),
                    cidade: d.endereco.cidade.trim(),
                    uf: d.endereco.uf,
                },
            };
            const r = criando ? await api.post<{ data: Paciente }>('/pacientes', corpo) : await api.put<{ data: Paciente }>(`/pacientes/${paciente.id}`, corpo);
            return r.data.data;
        },
        onSuccess: (p) => {
            qc.invalidateQueries({ queryKey: ['pacientes'] });
            qc.invalidateQueries({ queryKey: ['paciente', p.id] });
            qc.invalidateQueries({ queryKey: ['dashboard'] });
            toast(criando ? 'Paciente cadastrado' : 'Paciente salvo');
            onSalvo(p);
        },
        onError: (e) => setErroGeral(aplicarErrosServidor(e, setError, CAMPOS)),
    });

    // Máscaras: reescrevem o texto digitado antes de o react-hook-form ler o valor.
    const comMascara = (reg: ReturnType<typeof register>, mascara: (s: string) => string) => ({
        ...reg,
        onChange: (e: ChangeEvent<HTMLInputElement>) => {
            e.target.value = mascara(e.target.value);
            return reg.onChange(e);
        },
    });

    return (
        <form
            noValidate
            onSubmit={handleSubmit((d) => {
                setErroGeral(null);
                salvar.mutate(d);
            })}
            className="flex flex-col gap-4"
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="CPF" erro={errors.cpf?.message} dica={criando ? undefined : 'O CPF não pode ser alterado.'}>
                    {(a) => (
                        <Input {...a} {...comMascara(register('cpf'), mascaraCpf)} inputMode="numeric" placeholder="000.000.000-00" readOnly={!criando} disabled={!criando} autoComplete="off" data-autofocus={criando || undefined} />
                    )}
                </Field>
                <Field label="Data de nascimento" erro={errors.dataNasc?.message} opcional>
                    {(a) => <Input {...a} {...register('dataNasc')} type="date" max={ymd(new Date())} />}
                </Field>
                <Field label="Nome completo" erro={errors.nome?.message} className="sm:col-span-2">
                    {(a) => <Input {...a} {...register('nome')} autoComplete="off" data-autofocus={!criando || undefined} />}
                </Field>
                <Field label="Telefone / WhatsApp" erro={errors.telefone?.message} opcional>
                    {(a) => <Input {...a} {...comMascara(register('telefone'), mascaraTelefone)} inputMode="tel" placeholder="(38) 9 0000-0000" autoComplete="off" />}
                </Field>
                <Field label="CEP" erro={errors.endereco?.cep?.message} opcional>
                    {(a) => <Input {...a} {...comMascara(register('endereco.cep'), mascaraCep)} inputMode="numeric" placeholder="00000-000" autoComplete="off" />}
                </Field>
                <Field label="Rua" erro={errors.endereco?.rua?.message} opcional>
                    {(a) => <Input {...a} {...register('endereco.rua')} autoComplete="off" />}
                </Field>
                <Field label="Número" erro={errors.endereco?.numero?.message} opcional>
                    {(a) => <Input {...a} {...register('endereco.numero')} autoComplete="off" />}
                </Field>
                <Field label="Bairro" erro={errors.endereco?.bairro?.message}>
                    {(a) => <Input {...a} {...register('endereco.bairro')} autoComplete="off" />}
                </Field>
                <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-3">
                    <Field label="Cidade" erro={errors.endereco?.cidade?.message}>
                        {(a) => <Input {...a} {...register('endereco.cidade')} autoComplete="off" />}
                    </Field>
                    <Field label="UF" erro={errors.endereco?.uf?.message}>
                        {(a) => (
                            <Select {...a} {...register('endereco.uf')}>
                                {UFS.map((u) => (
                                    <option key={u}>{u}</option>
                                ))}
                            </Select>
                        )}
                    </Field>
                </div>
                <Field
                    label="Informações adicionais (alergias, medicamentos, condições)"
                    erro={errors.infAdicionais?.message}
                    opcional
                    className="sm:col-span-2"
                    dica={
                        <span className="inline-flex items-center gap-1.5">
                            <Lock className="size-3.5" aria-hidden="true" /> Dado de saúde: fica guardado criptografado no banco (LGPD).
                        </span>
                    }
                >
                    {(a) => <Textarea {...a} {...register('infAdicionais')} rows={3} placeholder="Ex.: alergia a penicilina; usa anticoagulante." />}
                </Field>
            </div>

            {erroGeral && (
                <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
                    {erroGeral}
                </p>
            )}

            <div className="flex flex-wrap justify-end gap-2.5 pt-1">
                <Button variante="ghost" onClick={onCancelar}>
                    Cancelar
                </Button>
                <Button type="submit" carregando={salvar.isPending}>
                    {criando ? 'Cadastrar paciente' : 'Salvar alterações'}
                </Button>
            </div>
        </form>
    );
}

/** O mesmo formulário dentro de uma gaveta lateral. */
export function PacienteFormDrawer({ aberto, onClose, paciente, onSalvo }: { aberto: boolean; onClose: () => void; paciente?: Paciente; onSalvo?: (p: Paciente) => void }) {
    return (
        <Drawer aberto={aberto} onClose={onClose} titulo={paciente ? 'Editar paciente' : 'Novo paciente'}>
            <PacienteForm
                paciente={paciente}
                onCancelar={onClose}
                onSalvo={(p) => {
                    onClose();
                    onSalvo?.(p);
                }}
            />
        </Drawer>
    );
}
