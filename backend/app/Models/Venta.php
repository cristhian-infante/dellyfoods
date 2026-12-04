<?php

namespace App\Models;

use App\Enums\EstadoVenta;
use App\Enums\TipoComprobanteVenta;
use App\Enums\TipoDocumentoIdentidad;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Pedido que el vendedor arma y el cajero cobra. Al cobrarse recibe serie y número
 * y descuenta el stock. Los cambios de estado pasan por App\Services\VentaService.
 */
class Venta extends Model
{
    protected $table = 'ventas';

    protected $fillable = [
        'sucursal_id',
        'sesion_caja_id',
        'vendedor_id',
        'cajero_id',
        'tipo_comprobante',
        'serie_comprobante_id',
        'serie',
        'numero',
        'moneda',
        'cliente_id',
        'cliente_doc_tipo',
        'cliente_doc_numero',
        'cliente_nombre',
        'cliente_direccion',
        'op_gravada',
        'op_exonerada',
        'op_inafecta',
        'igv',
        'descuento',
        'total',
        'estado',
        'emitida_en',
        'anulada_en',
        'anulada_por',
        'motivo_anulacion',
        'observaciones',
    ];

    protected function casts(): array
    {
        return [
            'tipo_comprobante' => TipoComprobanteVenta::class,
            'cliente_doc_tipo' => TipoDocumentoIdentidad::class,
            'estado' => EstadoVenta::class,
            'op_gravada' => 'decimal:2',
            'op_exonerada' => 'decimal:2',
            'op_inafecta' => 'decimal:2',
            'igv' => 'decimal:2',
            'descuento' => 'decimal:2',
            'total' => 'decimal:2',
            'emitida_en' => 'datetime',
            'anulada_en' => 'datetime',
        ];
    }

    public function sucursal(): BelongsTo
    {
        return $this->belongsTo(Sucursal::class);
    }

    public function sesionCaja(): BelongsTo
    {
        return $this->belongsTo(SesionCaja::class);
    }

    public function vendedor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'vendedor_id');
    }

    public function cajero(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cajero_id');
    }

    public function anuladaPor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'anulada_por');
    }

    public function cliente(): BelongsTo
    {
        return $this->belongsTo(Cliente::class);
    }

    public function detalles(): HasMany
    {
        return $this->hasMany(DetalleVenta::class);
    }

    public function pagos(): HasMany
    {
        return $this->hasMany(PagoVenta::class);
    }

    /** "B001-00000123", o null si aún no se cobra. */
    public function numeroComprobante(): ?string
    {
        return $this->serie && $this->numero
            ? sprintf('%s-%08d', $this->serie, $this->numero)
            : null;
    }
}
