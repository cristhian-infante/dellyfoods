<?php

namespace App\Http\Resources;

use App\Models\SesionCaja;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin SesionCaja
 *
 * `resumen` (saldo por método) lo agrega el controlador con withResumen().
 */
class SesionCajaResource extends JsonResource
{
    /** @var array<string, array{ingresos: float, egresos: float, saldo: float}>|null */
    private ?array $resumen = null;

    public function withResumen(array $resumen): static
    {
        $this->resumen = $resumen;

        return $this;
    }

    public function toArray(Request $request): array
    {
        $nombre = fn ($u) => $u ? trim($u->name.' '.$u->apellido) : null;

        return [
            'id' => $this->id,
            'sucursal' => $this->whenLoaded('sucursal', fn () => [
                'id' => $this->sucursal->id,
                'nombre' => $this->sucursal->nombre,
            ]),
            'turno' => $this->turno,
            'fecha_sesion' => $this->fecha_sesion?->toDateString(),
            'estado' => $this->estado,
            'monto_inicial' => (float) $this->monto_inicial,
            'abierta_en' => $this->abierta_en?->toIso8601String(),
            'abierta_por' => $this->whenLoaded('usuario', fn () => $nombre($this->usuario)),
            'cerrada_en' => $this->cerrada_en?->toIso8601String(),
            'cerrada_por' => $this->whenLoaded('cerradaPor', fn () => $nombre($this->cerradaPor)),
            'efectivo_sistema' => $this->efectivo_sistema !== null ? (float) $this->efectivo_sistema : null,
            'efectivo_declarado' => $this->efectivo_declarado !== null ? (float) $this->efectivo_declarado : null,
            'diferencia_efectivo' => $this->diferencia_efectivo !== null ? (float) $this->diferencia_efectivo : null,
            'observaciones' => $this->observaciones,
            'resumen' => $this->when($this->resumen !== null, fn () => $this->resumen),
            'arqueos' => $this->whenLoaded('arqueos', fn () => $this->arqueos->map(fn ($a) => [
                'metodo_pago' => $a->metodo_pago,
                'monto_sistema' => (float) $a->monto_sistema,
                'monto_declarado' => (float) $a->monto_declarado,
                'diferencia' => (float) $a->diferencia,
            ])->values()),
            'movimientos' => $this->whenLoaded('movimientos', fn () => $this->movimientos->map(fn ($m) => [
                'id' => $m->id,
                'fecha' => $m->created_at?->toIso8601String(),
                'tipo' => $m->tipo,
                'categoria' => $m->categoria,
                'metodo_pago' => $m->metodo_pago,
                'monto' => (float) $m->monto,
                'codigo_operacion' => $m->codigo_operacion,
                'descripcion' => $m->descripcion,
                'usuario' => $m->relationLoaded('usuario') ? $nombre($m->usuario) : null,
            ])->values()),
        ];
    }
}
