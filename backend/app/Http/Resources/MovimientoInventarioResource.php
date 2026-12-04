<?php

namespace App\Http\Resources;

use App\Models\MovimientoInventario;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin MovimientoInventario */
class MovimientoInventarioResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'fecha' => $this->created_at?->toIso8601String(),
            'sucursal' => $this->whenLoaded('sucursal', fn () => [
                'id' => $this->sucursal->id,
                'nombre' => $this->sucursal->nombre,
            ]),
            'tipo' => $this->tipo,
            'motivo' => $this->motivo,
            'cantidad' => (float) $this->cantidad,
            'saldo_posterior' => (float) $this->saldo_posterior,
            'costo_unitario' => $this->costo_unitario !== null ? (float) $this->costo_unitario : null,
            'usuario' => $this->whenLoaded('usuario', fn () => [
                'id' => $this->usuario->id,
                'nombre' => trim($this->usuario->name.' '.$this->usuario->apellido),
            ]),
            'referencia_tipo' => $this->referencia_tipo,
            'referencia_id' => $this->referencia_id,
            'observaciones' => $this->observaciones,
        ];
    }
}
