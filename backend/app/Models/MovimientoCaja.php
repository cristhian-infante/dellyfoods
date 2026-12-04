<?php

namespace App\Models;

use App\Enums\CategoriaMovimientoCaja;
use App\Enums\MetodoPago;
use App\Enums\TipoMovimientoCaja;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Entrada o salida de dinero de una caja. Inmutable: se crea desde App\Services\CajaService
 * y los errores se corrigen con un movimiento inverso.
 */
class MovimientoCaja extends Model
{
    protected $table = 'movimientos_caja';

    protected $fillable = [
        'sesion_caja_id',
        'sucursal_id',
        'user_id',
        'tipo',
        'categoria',
        'metodo_pago',
        'monto',
        'codigo_operacion',
        'referencia_tipo',
        'referencia_id',
        'descripcion',
    ];

    protected function casts(): array
    {
        return [
            'tipo' => TipoMovimientoCaja::class,
            'categoria' => CategoriaMovimientoCaja::class,
            'metodo_pago' => MetodoPago::class,
            'monto' => 'decimal:2',
        ];
    }

    public function sesion(): BelongsTo
    {
        return $this->belongsTo(SesionCaja::class, 'sesion_caja_id');
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
