<?php

namespace App\Http\Resources;

use App\Models\Compra;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Compra */
class CompraResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $nombre = fn ($u) => $u ? trim($u->name.' '.$u->apellido) : null;

        return [
            'id' => $this->id,
            'sucursal' => $this->whenLoaded('sucursal', fn () => ['id' => $this->sucursal->id, 'nombre' => $this->sucursal->nombre]),
            'proveedor' => $this->whenLoaded('proveedor', fn () => $this->proveedor ? [
                'id' => $this->proveedor->id,
                'nombre' => $this->proveedor->nombre,
                'tipo_documento' => $this->proveedor->tipo_documento,
                'numero_documento' => $this->proveedor->numero_documento,
            ] : null),
            'tipo_comprobante' => $this->tipo_comprobante,
            'serie_comprobante' => $this->serie_comprobante,
            'numero_comprobante' => $this->numero_comprobante,
            'documento' => $this->documento(),
            'condicion_pago' => $this->condicion_pago,
            'metodo_pago' => $this->metodo_pago,
            'pagado_desde_caja' => (bool) $this->pagado_desde_caja,
            'subtotal' => (float) $this->subtotal,
            'igv' => (float) $this->igv,
            'total' => (float) $this->total,
            'fecha_compra' => $this->fecha_compra?->toDateString(),
            'fecha_vencimiento' => $this->fecha_vencimiento?->toDateString(),
            'estado' => $this->estado,
            'pagada' => $this->estaPagada(),
            'pagada_en' => $this->pagada_en?->toIso8601String(),
            'registrada_por' => $this->whenLoaded('usuario', fn () => $nombre($this->usuario)),
            'pagada_por' => $this->whenLoaded('pagadaPor', fn () => $nombre($this->pagadaPor)),
            'anulada_en' => $this->anulada_en?->toIso8601String(),
            'anulada_por' => $this->whenLoaded('anuladaPor', fn () => $nombre($this->anuladaPor)),
            'motivo_anulacion' => $this->motivo_anulacion,
            'observaciones' => $this->observaciones,
            'items_count' => $this->whenCounted('detalles'),
            'detalles' => $this->whenLoaded('detalles', fn () => $this->detalles->map(fn ($d) => [
                'id' => $d->id,
                'producto_id' => $d->producto_id,
                'producto' => $d->relationLoaded('producto') ? $d->producto->nombre : null,
                'sku' => $d->relationLoaded('producto') ? $d->producto->sku : null,
                'unidad' => $d->relationLoaded('producto') ? $d->producto->unidad : null,
                'cantidad' => (float) $d->cantidad,
                'costo_unitario' => (float) $d->costo_unitario,
                'subtotal' => (float) $d->subtotal,
            ])->values()),
            'creada_en' => $this->created_at?->toIso8601String(),
        ];
    }
}
