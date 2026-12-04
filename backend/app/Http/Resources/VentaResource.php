<?php

namespace App\Http\Resources;

use App\Models\Venta;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Venta */
class VentaResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $nombre = fn ($u) => $u ? trim($u->name.' '.$u->apellido) : null;

        return [
            'id' => $this->id,
            'sucursal' => $this->whenLoaded('sucursal', fn () => [
                'id' => $this->sucursal->id,
                'nombre' => $this->sucursal->nombre,
                'direccion' => $this->sucursal->direccion,
                'telefono' => $this->sucursal->telefono,
            ]),
            'estado' => $this->estado,
            'tipo_comprobante' => $this->tipo_comprobante,
            'serie' => $this->serie,
            'numero' => $this->numero,
            'comprobante' => $this->numeroComprobante(),
            'vendedor_id' => $this->vendedor_id,
            'vendedor' => $this->whenLoaded('vendedor', fn () => $nombre($this->vendedor)),
            'cajero' => $this->whenLoaded('cajero', fn () => $nombre($this->cajero)),
            'cliente' => [
                'id' => $this->cliente_id,
                'doc_tipo' => $this->cliente_doc_tipo,
                'doc_numero' => $this->cliente_doc_numero,
                'nombre' => $this->cliente_nombre,
                'direccion' => $this->cliente_direccion,
            ],
            'op_gravada' => (float) $this->op_gravada,
            'op_exonerada' => (float) $this->op_exonerada,
            'op_inafecta' => (float) $this->op_inafecta,
            'igv' => (float) $this->igv,
            'descuento' => (float) $this->descuento,
            'total' => (float) $this->total,
            'items_count' => $this->whenCounted('detalles'),
            'detalles' => $this->whenLoaded('detalles', fn () => $this->detalles->map(fn ($d) => [
                'id' => $d->id,
                'producto_id' => $d->producto_id,
                'descripcion' => $d->descripcion,
                'unidad' => $d->unidad,
                'cantidad' => (float) $d->cantidad,
                'precio_unitario' => (float) $d->precio_unitario,
                'afectacion_igv' => $d->afectacion_igv,
                'igv' => (float) $d->igv,
                'subtotal' => (float) $d->subtotal,
            ])->values()),
            'pagos' => $this->whenLoaded('pagos', fn () => $this->pagos->map(fn ($p) => [
                'id' => $p->id,
                'metodo_pago' => $p->metodo_pago,
                'monto' => (float) $p->monto,
                'monto_recibido' => $p->monto_recibido !== null ? (float) $p->monto_recibido : null,
                'vuelto' => (float) $p->vuelto,
                'codigo_operacion' => $p->codigo_operacion,
            ])->values()),
            'observaciones' => $this->observaciones,
            'creada_en' => $this->created_at?->toIso8601String(),
            'emitida_en' => $this->emitida_en?->toIso8601String(),
            'anulada_en' => $this->anulada_en?->toIso8601String(),
            'anulada_por' => $this->whenLoaded('anuladaPor', fn () => $nombre($this->anuladaPor)),
            'motivo_anulacion' => $this->motivo_anulacion,
        ];
    }
}
