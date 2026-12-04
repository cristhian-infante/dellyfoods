<?php

namespace App\Models;

use App\Enums\AfectacionIgv;
use App\Enums\UnidadMedida;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Línea de una venta. Copia nombre, unidad y precio del producto al momento del pedido. */
class DetalleVenta extends Model
{
    protected $table = 'detalle_ventas';

    protected $fillable = [
        'venta_id',
        'producto_id',
        'descripcion',
        'unidad',
        'cantidad',
        'precio_unitario',
        'afectacion_igv',
        'igv',
        'subtotal',
    ];

    protected function casts(): array
    {
        return [
            'unidad' => UnidadMedida::class,
            'afectacion_igv' => AfectacionIgv::class,
            'cantidad' => 'decimal:3',
            'precio_unitario' => 'decimal:2',
            'igv' => 'decimal:2',
            'subtotal' => 'decimal:2',
        ];
    }

    public function venta(): BelongsTo
    {
        return $this->belongsTo(Venta::class);
    }

    public function producto(): BelongsTo
    {
        return $this->belongsTo(Producto::class);
    }
}
