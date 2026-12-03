<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class TipoAtendimentoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('admin') ?? false;
    }

    public function rules(): array
    {
        $tipo = $this->route('tipo');

        return [
            'nome' => ['required', 'string', 'max:60', Rule::unique('tipo_atendimento', 'NomeTipo')->ignore($tipo?->Codigo, 'Codigo')],
            'duracao' => ['required', 'integer', 'min:15', 'max:480', 'multiple_of:15'],
            'descricao' => ['nullable', 'string', 'max:255'],
            'valor' => ['nullable', 'numeric', 'min:0', 'max:100000'],
            'ativo' => ['boolean'],
        ];
    }

    public function dados(): array
    {
        $v = $this->validated();

        return [
            'NomeTipo' => $v['nome'], 'Duracao' => $v['duracao'], 'Descricao' => $v['descricao'] ?? null,
            'Valor' => $v['valor'] ?? null, 'Ativo' => $v['ativo'] ?? true,
        ];
    }
}
