<?php

namespace App\Models;

use App\Enums\EstadoProduccion;
use App\Enums\Turno;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Orden de producción por turno. Borrador: se planifica y edita sin tocar stock.
 * Completada: descontó insumos y sumó el producto terminado. Los cambios pasan por ProduccionService.
 */
class Produccion extends Model
{
    protected $table = 'producciones';

    protected $fillable = [
        'sucursal_id',
        'user_id',
        'turno',
        'fecha_produccion',
        'estado',
        'completada_en',
        'completada_por',
        'anulada_en',
        'anulada_por',
        'motivo_anulacion',
        'observaciones',
    ];

    protected function casts(): array
    {
        return [
            'turno' => Turno::class,
            'estado' => EstadoProduccion::class,
            'fecha_produccion' => 'date',
            'completada_en' => 'datetime',
            'anulada_en' => 'datetime',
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

    public function completadaPor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'completada_por');
    }

    public function anuladaPor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'anulada_por');
    }

    public function detalles(): HasMany
    {
        return $this->hasMany(DetalleProduccion::class, 'produccion_id');
    }
}
