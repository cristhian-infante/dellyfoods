<?php

namespace App\Models;

use App\Enums\MetodoPago;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Pago de una venta (una venta puede pagarse con varios métodos). */
class PagoVenta extends Model
{
    protected $table = 'pagos_venta';

    protected $fillable = [
        'venta_id',
        'sesion_caja_id',
        'metodo_pago',
        'monto',
        'monto_recibido',
        'vuelto',
        'codigo_operacion',
        'codigo_operacion_actualizado_en',
        'codigo_operacion_actualizado_por',
    ];

    protected function casts(): array
    {
        return [
            'metodo_pago' => MetodoPago::class,
            'monto' => 'decimal:2',
            'monto_recibido' => 'decimal:2',
            'vuelto' => 'decimal:2',
            'codigo_operacion_actualizado_en' => 'datetime',
        ];
    }

    public function venta(): BelongsTo
    {
        return $this->belongsTo(Venta::class);
    }
}
