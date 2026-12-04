<?php

namespace App\Http\Resources;

use App\Models\Receta;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Receta */
class RecetaResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $detallesCargados = $this->relationLoaded('detalles');

        return [
            'id' => $this->id,
            'producto' => $this->whenLoaded('producto', fn () => [
                'id' => $this->producto->id,
                'nombre' => $this->producto->nombre,
                'sku' => $this->producto->sku,
                'unidad' => $this->producto->unidad,
            ]),
            'producto_id' => $this->producto_id,
            'nombre' => $this->nombre,
            'descripcion' => $this->descripcion,
            'cantidad_rendimiento' => (float) $this->cantidad_rendimiento,
            'activo' => (bool) $this->activo,
            'costo_unitario_estimado' => $this->when($detallesCargados, fn () => $this->costoUnitarioEstimado()),
            'insumos' => $this->whenLoaded('detalles', fn () => $this->detalles->map(fn ($d) => [
                'id' => $d->id,
                'insumo_producto_id' => $d->insumo_producto_id,
                'insumo' => $d->relationLoaded('insumo') ? $d->insumo->nombre : null,
                'sku' => $d->relationLoaded('insumo') ? $d->insumo->sku : null,
                'unidad' => $d->relationLoaded('insumo') ? $d->insumo->unidad : null,
                'contenido_cantidad' => $d->relationLoaded('insumo') && $d->insumo->contenido_cantidad !== null ? (float) $d->insumo->contenido_cantidad : null,
                'contenido_unidad' => $d->relationLoaded('insumo') ? $d->insumo->contenido_unidad : null,
                'costo_unitario' => $d->relationLoaded('insumo') ? (float) $d->insumo->precio_costo : null,
                'cantidad' => (float) $d->cantidad,
            ])->values()),
            'actualizada_en' => $this->updated_at?->toIso8601String(),
        ];
    }
}
