<?php

namespace App\Models;

use App\Enums\EstadoSesionCaja;
use App\Enums\Turno;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Turno de caja de una sucursal. Solo puede haber una abierta por sucursal. */
class SesionCaja extends Model
{
    protected $table = 'sesiones_caja';

    protected $fillable = [
        'sucursal_id',
        'user_id',
        'turno',
        'fecha_sesion',
        'monto_inicial',
        'efectivo_declarado',
        'efectivo_sistema',
        'diferencia_efectivo',
        'estado',
        'abierta_en',
        'cerrada_en',
        'cerrada_por',
        'observaciones',
    ];

    protected function casts(): array
    {
        return [
            'turno' => Turno::class,
            'estado' => EstadoSesionCaja::class,
            'fecha_sesion' => 'date',
            'monto_inicial' => 'decimal:2',
            'efectivo_declarado' => 'decimal:2',
            'efectivo_sistema' => 'decimal:2',
            'diferencia_efectivo' => 'decimal:2',
            'abierta_en' => 'datetime',
            'cerrada_en' => 'datetime',
        ];
    }

    public function sucursal(): BelongsTo
    {
        return $this->belongsTo(Sucursal::class);
    }

    /** Quien abrió la caja. */
    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function cerradaPor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cerrada_por');
    }

    public function movimientos(): HasMany
    {
        return $this->hasMany(MovimientoCaja::class);
    }

    public function arqueos(): HasMany
    {
        return $this->hasMany(ArqueoCaja::class);
    }

    public function scopeAbierta(Builder $query): Builder
    {
        return $query->where('estado', EstadoSesionCaja::Abierta);
    }

    public function estaAbierta(): bool
    {
        return $this->estado === EstadoSesionCaja::Abierta;
    }
}
