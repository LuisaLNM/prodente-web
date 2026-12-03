<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class UsuarioRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('admin') ?? false;
    }

    public function rules(): array
    {
        $usuario = $this->route('usuario');
        $criando = $this->isMethod('post');

        return [
            'nome' => ['required', 'string', 'max:100'],
            'login' => ['required', 'string', 'min:3', 'max:40', 'regex:/^[a-z0-9._-]+$/', Rule::unique('usuario', 'Login')->ignore($usuario?->Codigo, 'Codigo')],
            'email' => ['nullable', 'email:rfc', 'max:120', Rule::unique('usuario', 'Email')->ignore($usuario?->Codigo, 'Codigo')],
            'perfil' => ['required', Rule::in(['Admin', 'Recepcao'])],
            'ativo' => ['boolean'],
            'senha' => [$criando ? 'required' : 'nullable', 'string', 'max:200', Password::defaults()],
        ];
    }

    public function messages(): array
    {
        return ['login.regex' => 'Use só letras minúsculas, números, ponto, hífen ou sublinhado.'];
    }
}
