<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Paciente extends Model
{
    protected $table = 'paciente';

    protected $primaryKey = 'CPF';

    protected $keyType = 'string';   // a chave é texto (CPF), não número

    public $incrementing = false;    // e não é AUTO_INCREMENT

    public $timestamps = false;

    protected $fillable = ['CPF', 'Nome', 'Telefone', 'DataNasc', 'InfAdicionais', 'CodEndereco'];

    protected function casts(): array
    {
        return [
            'DataNasc' => 'date:Y-m-d',
            // Criptografia em repouso: o Laravel cifra com AES-256 (chave APP_KEY)
            // ao salvar e decifra ao ler. No banco fica um texto ilegível.
            'InfAdicionais' => 'encrypted',
            'CriadoEm' => 'datetime',
        ];
    }

    /** Ao criar um paciente, gera o identificador público (Uuid). */
    protected static function booted(): void
    {
        static::creating(function (Paciente $p) {
            $p->Uuid ??= (string) Str::uuid();
        });
    }

    /**
     * As rotas usam o Uuid: /api/pacientes/9b1c...  (nunca /api/pacientes/15881399803).
     * CPF em URL ficaria no histórico do navegador e nos logs do servidor.
     */
    public function getRouteKeyName(): string
    {
        return 'Uuid';
    }

    public function endereco(): BelongsTo
    {
        return $this->belongsTo(Endereco::class, 'CodEndereco', 'Codigo');
    }

    public function atendimentos(): HasMany
    {
        return $this->hasMany(Atendimento::class, 'CPFpaciente', 'CPF');
    }

    /** CPF mascarado para listagens: ***.993.998-** */
    public function cpfMascarado(): string
    {
        $c = $this->CPF;

        return '***.'.substr($c, 3, 3).'.'.substr($c, 6, 3).'-**';
    }
}
