<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

class Atendimento extends Model
{
    public const STATUS = ['Agendado', 'Concluido', 'Faltou', 'Cancelado'];

    public const METODOS = ['Pix', 'Crédito', 'Débito', 'Dinheiro', 'Convênio'];

    protected $table = 'atendimento';

    protected $primaryKey = 'Codigo';

    public $timestamps = false;

    /** CPFpaciente/CodUsuario/Origem/GoogleEventId são definidos pelo servidor, não pelo formulário. */
    protected $fillable = ['DataHora', 'CodTipo', 'Valor', 'MetodoPagamento', 'Status', 'Observacoes'];

    protected function casts(): array
    {
        return [
            'DataHora' => 'datetime',
            'Valor' => 'decimal:2',
            'Observacoes' => 'encrypted', // anotação clínica = dado sensível
            'CriadoEm' => 'datetime',
        ];
    }

    public function paciente(): BelongsTo
    {
        return $this->belongsTo(Paciente::class, 'CPFpaciente', 'CPF');
    }

    public function tipo(): BelongsTo
    {
        return $this->belongsTo(TipoAtendimento::class, 'CodTipo', 'Codigo');
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'CodUsuario', 'Codigo');
    }

    public function fim(): Carbon
    {
        return $this->DataHora->copy()->addMinutes($this->tipo->Duracao);
    }

    public function pagamentoPendente(): bool
    {
        return $this->Status === 'Concluido' && $this->Valor === null;
    }
}
