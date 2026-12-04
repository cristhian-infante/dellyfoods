<?php

namespace App\Models;

use App\Enums\MetodoPago;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Conteo de un método de pago al cerrar la caja. */
class ArqueoCaja extends Model
{
    protected $table = 'arqueos_caja';

    protected $fillable = [
        'sesion_caja_id',
        'metodo_pago',
        'monto_sistema',
        'monto_declarado',
        'diferencia',
    ];

    protected function casts(): array
    {
        return [
            'metodo_pago' => MetodoPago::class,
            'monto_sistema' => 'decimal:2',
            'monto_declarado' => 'decimal:2',
            'diferencia' => 'decimal:2',
        ];
    }

    public function sesion(): BelongsTo
    {
        return $this->belongsTo(SesionCaja::class, 'sesion_caja_id');
    }
}
