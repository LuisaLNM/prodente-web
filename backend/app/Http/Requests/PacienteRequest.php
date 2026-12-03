<?php

namespace App\Http\Requests;

use App\Rules\CpfValido;
use App\Support\Cpf;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validação do cadastro/edição de paciente (feita NO SERVIDOR).
 * A validação do React é só para o usuário ver o erro mais rápido;
 * esta aqui é a que vale, porque qualquer um pode chamar a API sem o React.
 */
class PacienteRequest extends FormRequest
{
    public const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** Antes de validar: tira máscara (pontos, traços, parênteses) e espaços. */
    protected function prepareForValidation(): void
    {
        $end = (array) $this->input('endereco', []);
        if ($this->has('cpf')) { // só mexe no CPF se ele veio (na edição ele nem deve vir)
            $this->merge(['cpf' => Cpf::digitos($this->input('cpf'))]);
        }
        $this->merge([
            'telefone' => preg_replace('/\D/', '', (string) $this->input('telefone')) ?: null,
            'endereco' => array_merge($end, [
                'cep' => preg_replace('/\D/', '', (string) ($end['cep'] ?? '')) ?: null,
                'uf' => strtoupper((string) ($end['uf'] ?? '')),
            ]),
        ]);
    }

    public function rules(): array
    {
        $criando = $this->isMethod('post');

        return [
            // O CPF é a chave primária: só é informado na criação.
            'cpf' => $criando ? ['required', new CpfValido, Rule::unique('paciente', 'CPF')] : ['prohibited'],
            'nome' => ['required', 'string', 'min:3', 'max:100', "regex:/^[\pL\s'.-]+$/u"],
            'telefone' => ['nullable', 'regex:/^\d{10,11}$/'],
            'dataNasc' => ['nullable', 'date_format:Y-m-d', 'after:1900-01-01', 'before_or_equal:today'],
            'infAdicionais' => ['nullable', 'string', 'max:2000'],
            'endereco' => ['required', 'array'],
            'endereco.rua' => ['nullable', 'string', 'max:120'],
            'endereco.numero' => ['nullable', 'string', 'max:10'],
            'endereco.bairro' => ['required', 'string', 'max:60'],
            'endereco.cidade' => ['required', 'string', 'max:80'],
            'endereco.uf' => ['required', Rule::in(self::UFS)],
            'endereco.cep' => ['nullable', 'regex:/^\d{8}$/'],
        ];
    }

    public function messages(): array
    {
        return [
            'cpf.unique' => 'Já existe um paciente com este CPF.',
            'nome.regex' => 'O nome deve conter apenas letras.',
            'telefone.regex' => 'Telefone deve ter DDD + número (10 ou 11 dígitos).',
            'dataNasc.before_or_equal' => 'A data de nascimento não pode ser futura.',
        ];
    }

    /** Converte os nomes do JSON (camelCase) para as colunas do banco. */
    public function dadosPaciente(): array
    {
        $v = $this->validated();

        $dados = [
            'Nome' => trim($v['nome']),
            'Telefone' => $v['telefone'] ?? null,
            'DataNasc' => $v['dataNasc'] ?? null,
            'InfAdicionais' => isset($v['infAdicionais']) ? trim($v['infAdicionais']) : null,
        ];
        if (! empty($v['cpf']) && $this->isMethod('post')) {
            $dados['CPF'] = $v['cpf']; // só na criação
        }

        return $dados;
    }

    public function dadosEndereco(): array
    {
        $e = $this->validated()['endereco'];

        return [
            'Rua' => $e['rua'] ?? null, 'Numero' => $e['numero'] ?? null, 'Bairro' => $e['bairro'],
            'Cidade' => $e['cidade'], 'UF' => $e['uf'], 'CEP' => $e['cep'] ?? null,
        ];
    }
}
