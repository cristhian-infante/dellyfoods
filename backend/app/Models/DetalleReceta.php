<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Insumo de una receta y la cantidad que usa para el rendimiento de la receta. */
class DetalleReceta extends Model
{
    protected $table = 'detalle_recetas';

    protected $fillable = ['receta_id', 'insumo_producto_id', 'cantidad'];

    protected function casts(): array
    {
        return ['cantidad' => 'decimal:4'];
    }

    public function receta(): BelongsTo
    {
        return $this->belongsTo(Receta::class, 'receta_id');
    }

    public function insumo(): BelongsTo
    {
        return $this->belongsTo(Producto::class, 'insumo_producto_id');
    }
}
