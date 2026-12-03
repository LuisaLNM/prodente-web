<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * "API Resource" = o formato exato do JSON que sai da API.
 * Escolhemos campo a campo o que é enviado (trim na resposta):
 * nada sai por acidente só porque existe no banco.
 */
class TipoAtendimentoResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'codigo' => $this->Codigo,
            'nome' => $this->NomeTipo,
            'duracao' => $this->Duracao,
            'descricao' => $this->Descricao,
            'valor' => $this->Valor !== null ? (float) $this->Valor : null,
            'ativo' => $this->Ativo,
        ];
    }
}
