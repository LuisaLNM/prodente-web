<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UsuarioResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        // A senha (hash) e os contadores de tentativa NUNCA saem da API.
        return [
            'id' => $this->Codigo,
            'nome' => $this->Nome,
            'login' => $this->Login,
            'email' => $this->Email,
            'perfil' => $this->Perfil,
            'ativo' => $this->Ativo,
            'ultimoLogin' => $this->UltimoLogin?->format('Y-m-d\TH:i'),
            'googleConectado' => $this->relationLoaded('google') ? $this->google !== null : null,
        ];
    }
}
