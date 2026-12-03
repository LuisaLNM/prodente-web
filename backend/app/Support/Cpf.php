<?php

namespace App\Support;

/** Validação e geração de CPF pelo cálculo oficial dos dígitos verificadores. */
class Cpf
{
    public static function digitos(?string $valor): string
    {
        return preg_replace('/\D/', '', (string) $valor);
    }

    /** Calcula os 2 dígitos verificadores a partir dos 9 primeiros números. */
    public static function dv(string $nove): string
    {
        $soma = 0;
        for ($i = 0; $i < 9; $i++) {
            $soma += (int) $nove[$i] * (10 - $i);
        }
        $d1 = ($soma * 10) % 11 % 10;

        $soma = 0;
        for ($i = 0; $i < 9; $i++) {
            $soma += (int) $nove[$i] * (11 - $i);
        }
        $soma += $d1 * 2;
        $d2 = ($soma * 10) % 11 % 10;

        return $d1.$d2;
    }

    public static function valido(?string $valor): bool
    {
        $c = self::digitos($valor);
        if (strlen($c) !== 11 || preg_match('/^(\d)\1{10}$/', $c)) {
            return false; // tamanho errado ou 111.111.111-11, 000..., etc.
        }

        return substr($c, 9, 2) === self::dv(substr($c, 0, 9));
    }

    /** Gera um CPF válido (apenas para dados de exemplo). */
    public static function gerar(): string
    {
        $nove = '';
        for ($i = 0; $i < 9; $i++) {
            $nove .= mt_rand(0, 9);
        }

        return $nove.self::dv($nove);
    }
}
