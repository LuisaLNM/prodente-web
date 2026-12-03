<?php

namespace App\Http\Requests;

use App\Models\Atendimento;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AtendimentoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        // "150,00" -> "150.00"
        if (is_string($this->input('valor'))) {
            $v = str_replace(['R$', ' '], '', $this->input('valor'));
            $this->merge(['valor' => $v === '' ? null : str_replace(',', '.', str_replace('.', '', $v))]);
        }
    }

    public function rules(): array
    {
        $criando = $this->isMethod('post');

        return [
            'paciente' => $criando ? ['required', 'uuid', Rule::exists('paciente', 'Uuid')] : ['prohibited'],
            'tipo' => [$criando ? 'required' : 'sometimes', 'integer', Rule::exists('tipo_atendimento', 'Codigo')],
            'data' => [$criando ? 'required' : 'sometimes', 'date_format:Y-m-d'],
            'hora' => [$criando ? 'required' : 'sometimes', 'date_format:H:i'],
            'status' => ['sometimes', Rule::in(Atendimento::STATUS)],
            'valor' => ['nullable', 'numeric', 'min:0', 'max:100000', 'required_with:metodoPagamento'],
            'metodoPagamento' => ['nullable', Rule::in(Atendimento::METODOS), 'required_with:valor'],
            'observacoes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function messages(): array
    {
        return [
            'valor.required_with' => 'Informe o valor junto com a forma de pagamento.',
            'metodoPagamento.required_with' => 'Informe a forma de pagamento junto com o valor.',
        ];
    }
}
