<?php

namespace App\Models;

use App\Enums\TipoComprobanteVenta;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Serie de comprobante por sucursal y tipo (T001, B001, F001…) con su último correlativo. */
class SerieComprobante extends Model
{
    protected $table = 'series_comprobante';

    protected $fillable = [
        'sucursal_id',
        'tipo_comprobante',
        'serie',
        'ultimo_numero',
        'activo',
    ];

    protected function casts(): array
    {
        return [
            'tipo_comprobante' => TipoComprobanteVenta::class,
            'ultimo_numero' => 'integer',
            'activo' => 'boolean',
        ];
    }

    public function sucursal(): BelongsTo
    {
        return $this->belongsTo(Sucursal::class);
    }
}
