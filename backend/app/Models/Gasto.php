<?php

namespace App\Models;

use App\Enums\CategoriaGasto;
use App\Enums\MetodoPago;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Gasto operativo de una sucursal. No se borra: se anula (y si salió de la caja, se devuelve).
 * Los cambios pasan por App\Services\GastoService.
 */
class Gasto extends Model
{
    protected $table = 'gastos';

    protected $fillable = [
        'sucursal_id',
        'user_id',
        'sesion_caja_id',
        'categoria',
        'metodo_pago',
        'pagado_desde_caja',
        'monto',
        'fecha_gasto',
        'numero_comprobante',
        'descripcion',
        'anulado_en',
        'anulado_por',
        'motivo_anulacion',
    ];

    protected function casts(): array
    {
        return [
            'categoria' => CategoriaGasto::class,
            'metodo_pago' => MetodoPago::class,
            'pagado_desde_caja' => 'boolean',
            'monto' => 'decimal:2',
            'fecha_gasto' => 'date',
            'anulado_en' => 'datetime',
        ];
    }

    public function sucursal(): BelongsTo
    {
        return $this->belongsTo(Sucursal::class, 'sucursal_id');
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function anuladoPor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'anulado_por');
    }

    public function scopeVigentes(Builder $query): Builder
    {
        return $query->whereNull('anulado_en');
    }

    public function estaAnulado(): bool
    {
        return $this->anulado_en !== null;
    }
}
