<?php

namespace App\Http\Resources;

use App\Models\Gasto;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Gasto */
class GastoResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $nombre = fn ($u) => $u ? trim($u->name.' '.$u->apellido) : null;

        return [
            'id' => $this->id,
            'sucursal' => $this->whenLoaded('sucursal', fn () => ['id' => $this->sucursal->id, 'nombre' => $this->sucursal->nombre]),
            'categoria' => $this->categoria,
            'descripcion' => $this->descripcion,
            'monto' => (float) $this->monto,
            'metodo_pago' => $this->metodo_pago,
            'pagado_desde_caja' => (bool) $this->pagado_desde_caja,
            'fecha_gasto' => $this->fecha_gasto?->toDateString(),
            'numero_comprobante' => $this->numero_comprobante,
            'anulado' => $this->estaAnulado(),
            'anulado_en' => $this->anulado_en?->toIso8601String(),
            'anulado_por' => $this->whenLoaded('anuladoPor', fn () => $nombre($this->anuladoPor)),
            'motivo_anulacion' => $this->motivo_anulacion,
            'registrado_por' => $this->whenLoaded('usuario', fn () => $nombre($this->usuario)),
            'creado_en' => $this->created_at?->toIso8601String(),
        ];
    }
}
