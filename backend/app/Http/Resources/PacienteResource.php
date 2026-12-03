<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PacienteResource extends JsonResource
{
    /** true = ficha completa (tela de detalhe); false = linha da listagem. */
    public bool $completo = false;

    public function completo(): static
    {
        $this->completo = true;

        return $this;
    }

    public function toArray(Request $request): array
    {
        $base = [
            'id' => $this->Uuid,
            'nome' => $this->Nome,
            'cpfMascarado' => $this->cpfMascarado(),
            'telefone' => $this->Telefone,
            'dataNasc' => $this->DataNasc?->format('Y-m-d'),
            'cidade' => $this->endereco?->Cidade,
            'uf' => $this->endereco?->UF,
            'temAlerta' => filled($this->InfAdicionais),
            'totalAtendimentos' => $this->whenCounted('atendimentos'),
            'ultimoAtendimento' => $this->when(isset($this->ultimo_atendimento), fn () => substr((string) $this->ultimo_atendimento, 0, 16)),
            'criadoEm' => $this->CriadoEm?->format('Y-m-d'),
        ];

        if (! $this->completo) {
            return $base; // listagem: sem CPF completo, sem endereço, sem dado de saúde
        }

        return $base + [
            'cpf' => $this->CPF,
            'infAdicionais' => $this->InfAdicionais,
            'endereco' => $this->endereco ? [
                'rua' => $this->endereco->Rua, 'numero' => $this->endereco->Numero, 'bairro' => $this->endereco->Bairro,
                'cidade' => $this->endereco->Cidade, 'uf' => $this->endereco->UF, 'cep' => $this->endereco->CEP,
            ] : null,
            'atendimentos' => AtendimentoResource::collection($this->whenLoaded('atendimentos')),
        ];
    }
}
