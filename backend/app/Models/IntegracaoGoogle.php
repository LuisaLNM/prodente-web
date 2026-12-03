<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class IntegracaoGoogle extends Model
{
    protected $table = 'integracao_google';

    protected $primaryKey = 'CodUsuario';

    public $incrementing = false;

    public $timestamps = false;

    protected $fillable = ['CodUsuario', 'RefreshToken', 'CalendarId', 'EmailGoogle'];

    protected $hidden = ['RefreshToken'];

    protected function casts(): array
    {
        return [
            'RefreshToken' => 'encrypted', // quem tiver este token mexe na agenda do admin
            'ConectadoEm' => 'datetime',
        ];
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'CodUsuario', 'Codigo');
    }
}
