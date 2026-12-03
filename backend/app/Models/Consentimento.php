<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Consentimento extends Model
{
    /** Versão atual dos textos legais. Ao mudar a política, aumente a versão. */
    public const VERSAO = '2026-12';

    protected $table = 'consentimento';

    protected $primaryKey = 'Codigo';

    public $timestamps = false;

    protected $fillable = ['CPFpaciente', 'Tipo', 'Versao', 'IpHash'];
}
