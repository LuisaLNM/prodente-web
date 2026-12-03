<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TipoAtendimento extends Model
{
    protected $table = 'tipo_atendimento';

    protected $primaryKey = 'Codigo';

    public $timestamps = false;

    protected $fillable = ['NomeTipo', 'Duracao', 'Descricao', 'Valor', 'Ativo'];

    protected function casts(): array
    {
        return [
            'Duracao' => 'integer',
            'Valor' => 'decimal:2',
            'Ativo' => 'boolean',
        ];
    }

    public function atendimentos(): HasMany
    {
        return $this->hasMany(Atendimento::class, 'CodTipo', 'Codigo');
    }
}
