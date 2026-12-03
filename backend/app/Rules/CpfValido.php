<?php

namespace App\Rules;

use App\Support\Cpf;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** Regra de validação: o CPF precisa ter 11 dígitos e dígitos verificadores corretos. */
class CpfValido implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || ! Cpf::valido($value)) {
            $fail('CPF inválido.');
        }
    }
}
