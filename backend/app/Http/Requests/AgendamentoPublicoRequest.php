<?php

namespace App\Http\Requests;

use App\Rules\CpfValido;
use App\Services\Agenda;
use App\Support\Cpf;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

/** Formulário de agendamento do site (qualquer visitante, sem login). */
class AgendamentoPublicoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $end = (array) $this->input('endereco', []);
        $this->merge([
            'cpf' => Cpf::digitos($this->input('cpf')),
            'telefone' => preg_replace('/\D/', '', (string) $this->input('telefone')),
            'endereco' => array_merge($end, [
                'cep' => preg_replace('/\D/', '', (string) ($end['cep'] ?? '')) ?: null,
                'uf' => strtoupper((string) ($end['uf'] ?? '')),
            ]),
        ]);
    }

    public function rules(): array
    {
        return [
            'nome' => ['required', 'string', 'min:3', 'max:100', "regex:/^[\pL\s'.-]+$/u"],
            'cpf' => ['required', new CpfValido],
            'telefone' => ['required', 'regex:/^\d{10,11}$/'],
            'dataNasc' => ['nullable', 'date_format:Y-m-d', 'after:1900-01-01', 'before_or_equal:today'],
            'endereco' => ['required', 'array'],
            'endereco.rua' => ['nullable', 'string', 'max:120'],
            'endereco.numero' => ['nullable', 'string', 'max:10'],
            'endereco.bairro' => ['required', 'string', 'max:60'],
            'endereco.cidade' => ['required', 'string', 'max:80'],
            'endereco.uf' => ['required', Rule::in(PacienteRequest::UFS)],
            'endereco.cep' => ['nullable', 'regex:/^\d{8}$/'],
            'tipo' => ['required', 'integer', Rule::exists('tipo_atendimento', 'Codigo')->where('Ativo', true)],
            // Mesma janela que o calendário mostra: de hoje até JANELA_DIAS à frente.
            'data' => ['required', 'date_format:Y-m-d', 'after_or_equal:today', 'before_or_equal:'.$this->ultimoDia()->toDateString()],
            'hora' => ['required', 'date_format:H:i'],
            // LGPD: consentimento explícito (checkbox que o paciente marca; nunca vem marcado).
            'consentimento' => ['accepted'],
            'turnstile' => ['nullable', 'string', 'max:2048'],
        ];
    }

    public function messages(): array
    {
        return [
            'consentimento.accepted' => 'É preciso aceitar a Política de Privacidade para agendar.',
            'telefone.regex' => 'Telefone deve ter DDD + número.',
            'nome.regex' => 'O nome deve conter apenas letras.',
            'data.before_or_equal' => 'Só é possível agendar até '.$this->ultimoDia()->format('d/m/Y').'.',
        ];
    }

    private function ultimoDia(): Carbon
    {
        return now()->startOfDay()->addDays(Agenda::JANELA_DIAS);
    }
}
