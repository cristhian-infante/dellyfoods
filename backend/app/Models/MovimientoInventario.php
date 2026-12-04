<?php

namespace App\Models;

use App\Enums\MotivoMovimientoInventario;
use App\Enums\TipoMovimientoInventario;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Registro del kardex. Inmutable: se crea mediante App\Services\InventarioService
 * y nunca se edita ni se elimina (los errores se corrigen con un movimiento inverso).
 */
class MovimientoInventario extends Model
{
    protected $table = 'movimientos_inventario';

    protected $fillable = [
        'sucursal_id',
        'producto_id',
        'user_id',
        'tipo',
        'motivo',
        'cantidad',
        'saldo_posterior',
        'costo_unitario',
        'referencia_tipo',
        'referencia_id',
        'observaciones',
    ];

    protected function casts(): array
    {
        return [
            'tipo' => TipoMovimientoInventario::class,
            'motivo' => MotivoMovimientoInventario::class,
            'cantidad' => 'decimal:3',
            'saldo_posterior' => 'decimal:3',
            'costo_unitario' => 'decimal:4',
        ];
    }

    public function sucursal(): BelongsTo
    {
        return $this->belongsTo(Sucursal::class);
    }

    public function producto(): BelongsTo
    {
        return $this->belongsTo(Producto::class);
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
