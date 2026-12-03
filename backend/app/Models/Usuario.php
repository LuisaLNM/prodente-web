<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;

/**
 * Usuário da equipe (quem faz login no painel).
 * Estende "Authenticatable" para o sistema de login do Laravel funcionar
 * com a tabela "usuario" da disciplina.
 */
class Usuario extends Authenticatable
{
    protected $table = 'usuario';

    protected $primaryKey = 'Codigo';

    public $timestamps = false;

    /**
     * Repare que "Perfil", "TentativasFalhas" e "BloqueadoAte" NÃO estão aqui:
     * mesmo que alguém mande {"Perfil":"Admin"} numa requisição, o Eloquent ignora.
     * Isso é a proteção contra "mass assignment".
     */
    protected $fillable = ['Nome', 'Login', 'Email'];

    /** Nunca sai em JSON, mesmo se alguém esquecer de usar um Resource. */
    protected $hidden = ['Senha'];

    protected function casts(): array
    {
        return [
            'Ativo' => 'boolean',
            'Senha' => 'hashed', // ao atribuir texto, o Laravel grava o hash Argon2id
            'BloqueadoAte' => 'datetime',
            'UltimoLogin' => 'datetime',
        ];
    }

    /** Diz ao Laravel qual coluna guarda a senha (o padrão seria "password"). */
    public function getAuthPasswordName(): string
    {
        return 'Senha';
    }

    /** Não usamos "lembrar de mim": sessões expiram por inatividade. */
    public function getRememberTokenName(): string
    {
        return '';
    }

    public function isAdmin(): bool
    {
        return $this->Perfil === 'Admin';
    }

    public function google(): HasOne
    {
        return $this->hasOne(IntegracaoGoogle::class, 'CodUsuario', 'Codigo');
    }
}
