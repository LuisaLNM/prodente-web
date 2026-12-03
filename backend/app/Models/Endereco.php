<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Tabela "endereco".
 * O Laravel espera tabela "enderecos" e chave "id"; como o banco segue o
 * dicionário de dados da disciplina, informamos os nomes reais aqui.
 */
class Endereco extends Model
{
    protected $table = 'endereco';

    protected $primaryKey = 'Codigo';

    public $timestamps = false; // a tabela não tem created_at/updated_at

    /** Colunas que podem ser preenchidas em massa (proteção contra mass assignment). */
    protected $fillable = ['Rua', 'Numero', 'Bairro', 'Cidade', 'UF', 'CEP'];

    public function pacientes(): HasMany
    {
        return $this->hasMany(Paciente::class, 'CodEndereco', 'Codigo');
    }
}
