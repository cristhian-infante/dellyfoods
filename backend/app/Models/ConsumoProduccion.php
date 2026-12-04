<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Insumo usado en un producto de la orden: teórico (según receta) vs real. */
class ConsumoProduccion extends Model
{
    protected $table = 'consumos_produccion';

    protected $fillable = ['detalle_produccion_id', 'insumo_producto_id', 'cantidad_teorica', 'cantidad_real'];

    protected function casts(): array
    {
        return [
            'cantidad_teorica' => 'decimal:4',
            'cantidad_real' => 'decimal:4',
        ];
    }

    public function detalle(): BelongsTo
    {
        return $this->belongsTo(DetalleProduccion::class, 'detalle_produccion_id');
    }

    public function insumo(): BelongsTo
    {
        return $this->belongsTo(Producto::class, 'insumo_producto_id');
    }
}
