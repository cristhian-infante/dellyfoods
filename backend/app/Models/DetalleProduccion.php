<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Producto que se produce en la orden, con su receta (opcional) y el costo unitario calculado al completar. */
class DetalleProduccion extends Model
{
    protected $table = 'detalle_producciones';

    protected $fillable = ['produccion_id', 'receta_id', 'producto_id', 'cantidad_producida', 'costo_unitario'];

    protected function casts(): array
    {
        return [
            'cantidad_producida' => 'decimal:3',
            'costo_unitario' => 'decimal:4',
        ];
    }

    public function produccion(): BelongsTo
    {
        return $this->belongsTo(Produccion::class, 'produccion_id');
    }

    public function receta(): BelongsTo
    {
        return $this->belongsTo(Receta::class, 'receta_id');
    }

    public function producto(): BelongsTo
    {
        return $this->belongsTo(Producto::class, 'producto_id');
    }

    public function consumos(): HasMany
    {
        return $this->hasMany(ConsumoProduccion::class, 'detalle_produccion_id');
    }
}
