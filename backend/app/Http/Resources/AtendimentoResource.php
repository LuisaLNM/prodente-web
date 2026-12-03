<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AtendimentoResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->Codigo,
            'dataHora' => $this->DataHora->format('Y-m-d\TH:i'),
            'fim' => $this->relationLoaded('tipo') ? $this->fim()->format('Y-m-d\TH:i') : null,
            'tipo' => $this->whenLoaded('tipo', fn () => [
                'codigo' => $this->tipo->Codigo, 'nome' => $this->tipo->NomeTipo, 'duracao' => $this->tipo->Duracao,
            ]),
            'paciente' => $this->whenLoaded('paciente', fn () => [
                'id' => $this->paciente->Uuid, 'nome' => $this->paciente->Nome, 'telefone' => $this->paciente->Telefone,
            ]),
            'status' => $this->Status,
            'valor' => $this->Valor !== null ? (float) $this->Valor : null,
            'metodoPagamento' => $this->MetodoPagamento,
            'pagamentoPendente' => $this->pagamentoPendente(),
            'observacoes' => $this->Observacoes,
            'origem' => $this->Origem,
            'registradoPor' => $this->whenLoaded('usuario', fn () => $this->usuario?->Nome ?? 'Site'),
            'google' => $this->GoogleEventId !== null,
        ];
    }
}
