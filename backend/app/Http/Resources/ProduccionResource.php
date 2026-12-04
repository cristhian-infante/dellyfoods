<?php

namespace App\Http\Resources;

use App\Models\Produccion;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Produccion */
class ProduccionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $nombre = fn ($u) => $u ? trim($u->name.' '.$u->apellido) : null;

        return [
            'id' => $this->id,
            'sucursal' => $this->whenLoaded('sucursal', fn () => ['id' => $this->sucursal->id, 'nombre' => $this->sucursal->nombre]),
            'turno' => $this->turno,
            'fecha_produccion' => $this->fecha_produccion?->toDateString(),
            'estado' => $this->estado,
            'registrada_por' => $this->whenLoaded('usuario', fn () => $nombre($this->usuario)),
            'completada_en' => $this->completada_en?->toIso8601String(),
            'completada_por' => $this->whenLoaded('completadaPor', fn () => $nombre($this->completadaPor)),
            'anulada_en' => $this->anulada_en?->toIso8601String(),
            'anulada_por' => $this->whenLoaded('anuladaPor', fn () => $nombre($this->anuladaPor)),
            'motivo_anulacion' => $this->motivo_anulacion,
            'observaciones' => $this->observaciones,
            'detalles' => $this->whenLoaded('detalles', fn () => $this->detalles->map(fn ($d) => [
                'id' => $d->id,
                'producto_id' => $d->producto_id,
                'producto' => $d->relationLoaded('producto') ? $d->producto->nombre : null,
                'sku' => $d->relationLoaded('producto') ? $d->producto->sku : null,
                'unidad' => $d->relationLoaded('producto') ? $d->producto->unidad : null,
                'receta_id' => $d->receta_id,
                'receta' => $d->relationLoaded('receta') ? $d->receta?->nombre : null,
                'cantidad_producida' => (float) $d->cantidad_producida,
                'costo_unitario' => $d->costo_unitario !== null ? (float) $d->costo_unitario : null,
                'consumos' => $d->relationLoaded('consumos') ? $d->consumos->map(fn ($c) => [
                    'id' => $c->id,
                    'insumo_producto_id' => $c->insumo_producto_id,
                    'insumo' => $c->relationLoaded('insumo') ? $c->insumo->nombre : null,
                    'unidad' => $c->relationLoaded('insumo') ? $c->insumo->unidad : null,
                    'contenido_cantidad' => $c->relationLoaded('insumo') && $c->insumo->contenido_cantidad !== null ? (float) $c->insumo->contenido_cantidad : null,
                    'contenido_unidad' => $c->relationLoaded('insumo') ? $c->insumo->contenido_unidad : null,
                    'cantidad_teorica' => (float) $c->cantidad_teorica,
                    'cantidad_real' => (float) $c->cantidad_real,
                ])->values() : [],
            ])->values()),
            'creada_en' => $this->created_at?->toIso8601String(),
        ];
    }
}
