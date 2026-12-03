<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LogAuditoria extends Model
{
    protected $table = 'log_auditoria';

    protected $primaryKey = 'Codigo';

    public $timestamps = false;

    protected $fillable = ['CodUsuario', 'Acao', 'Entidade', 'Registro', 'IpHash'];

    protected function casts(): array
    {
        return ['Quando' => 'datetime'];
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'CodUsuario', 'Codigo');
    }

    /** Grava uma linha de auditoria. O IP vira hash (SHA-256 com a APP_KEY como "sal"). */
    public static function registrar(string $acao, ?string $entidade = null, ?string $registro = null, ?int $usuario = null): void
    {
        static::create([
            'CodUsuario' => $usuario ?? auth()->id(),
            'Acao' => $acao,
            'Entidade' => $entidade,
            'Registro' => $registro,
            'IpHash' => self::hashIp(request()->ip()),
        ]);
    }

    public static function hashIp(?string $ip): ?string
    {
        return $ip ? hash_hmac('sha256', $ip, (string) config('app.key')) : null;
    }
}
