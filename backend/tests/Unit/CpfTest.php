<?php

namespace Tests\Unit;

use App\Support\Cpf;
use PHPUnit\Framework\TestCase;

/**
 * Teste de unidade: testa só a classe Cpf, sem banco nem servidor.
 * (Os testes de "Feature" testam o sistema inteiro, chamando a API.)
 */
class CpfTest extends TestCase
{
    public function test_aceita_cpf_valido_com_ou_sem_mascara(): void
    {
        $this->assertTrue(Cpf::valido('529.982.247-25'));
        $this->assertTrue(Cpf::valido('52998224725'));
    }

    public function test_recusa_digito_verificador_errado(): void
    {
        $this->assertFalse(Cpf::valido('529.982.247-24'));
    }

    public function test_recusa_numeros_repetidos_e_tamanho_errado(): void
    {
        $this->assertFalse(Cpf::valido('111.111.111-11'));
        $this->assertFalse(Cpf::valido('000.000.000-00'));
        $this->assertFalse(Cpf::valido('1234567890'));
        $this->assertFalse(Cpf::valido(null));
    }

    public function test_calcula_os_dois_digitos_verificadores(): void
    {
        $this->assertSame('25', Cpf::dv('529982247'));
    }

    public function test_digitos_tira_a_mascara(): void
    {
        $this->assertSame('52998224725', Cpf::digitos('529.982.247-25'));
    }
}
