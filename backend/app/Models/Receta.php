<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Fórmula de un producto terminado: con estos insumos se obtienen `cantidad_rendimiento` unidades.
 * Las cantidades de insumo están en la unidad del insumo (ej. 0.5 saco de harina).
 */
class Receta extends Model
{
    protected $table = 'recetas';

    protected $fillable = ['producto_id', 'nombre', 'descripcion', 'cantidad_rendimiento', 'activo'];

    protected function casts(): array
    {
        return [
            'cantidad_rendimiento' => 'decimal:3',
            'activo' => 'boolean',
        ];
    }

    public function producto(): BelongsTo
    {
        return $this->belongsTo(Producto::class, 'producto_id');
    }

    public function detalles(): HasMany
    {
        return $this->hasMany(DetalleReceta::class, 'receta_id');
    }

    /** Costo estimado de una unidad producida con el costo actual de los insumos (requiere detalles.insumo). */
    public function costoUnitarioEstimado(): float
    {
        $rendimiento = (float) $this->cantidad_rendimiento;
        if ($rendimiento <= 0) {
            return 0.0;
        }

        $total = $this->detalles->sum(fn (DetalleReceta $d) => (float) $d->cantidad * (float) ($d->insumo?->precio_costo ?? 0));

        return round($total / $rendimiento, 4);
    }
}
