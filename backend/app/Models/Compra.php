<?php

namespace App\Models;

use App\Enums\CondicionPago;
use App\Enums\EstadoCompra;
use App\Enums\MetodoPago;
use App\Enums\TipoComprobanteCompra;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Compra a un proveedor: suma stock a la sucursal y actualiza el costo de los productos.
 * Los cambios de estado pasan por App\Services\CompraService.
 */
class Compra extends Model
{
    protected $table = 'compras';

    protected $fillable = [
        'sucursal_id',
        'proveedor_id',
        'user_id',
        'sesion_caja_id',
        'tipo_comprobante',
        'serie_comprobante',
        'numero_comprobante',
        'condicion_pago',
        'metodo_pago',
        'pagado_desde_caja',
        'subtotal',
        'igv',
        'total',
        'fecha_compra',
        'fecha_vencimiento',
        'estado',
        'pagada_en',
        'pagada_por',
        'anulada_en',
        'anulada_por',
        'motivo_anulacion',
        'observaciones',
    ];

    protected function casts(): array
    {
        return [
            'tipo_comprobante' => TipoComprobanteCompra::class,
            'condicion_pago' => CondicionPago::class,
            'metodo_pago' => MetodoPago::class,
            'estado' => EstadoCompra::class,
            'pagado_desde_caja' => 'boolean',
            'subtotal' => 'decimal:2',
            'igv' => 'decimal:2',
            'total' => 'decimal:2',
            'fecha_compra' => 'date',
            'fecha_vencimiento' => 'date',
            'pagada_en' => 'datetime',
            'anulada_en' => 'datetime',
        ];
    }

    public function sucursal(): BelongsTo
    {
        return $this->belongsTo(Sucursal::class, 'sucursal_id');
    }

    public function proveedor(): BelongsTo
    {
        return $this->belongsTo(Proveedor::class, 'proveedor_id');
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function pagadaPor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'pagada_por');
    }

    public function anuladaPor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'anulada_por');
    }

    public function detalles(): HasMany
    {
        return $this->hasMany(DetalleCompra::class, 'compra_id');
    }

    /** Compras a crédito registradas que aún no se pagan. */
    public function scopePorPagar(Builder $query): Builder
    {
        return $query->where('estado', EstadoCompra::Registrada->value)
            ->where('condicion_pago', CondicionPago::Credito->value)
            ->whereNull('pagada_en');
    }

    public function estaPagada(): bool
    {
        return $this->pagada_en !== null;
    }

    /** "F001-123" o "Compra #5" si no hay comprobante. */
    public function documento(): string
    {
        if ($this->tipo_comprobante === TipoComprobanteCompra::SinComprobante || ! $this->numero_comprobante) {
            return "Compra #{$this->id}";
        }

        return ($this->serie_comprobante ? $this->serie_comprobante.'-' : '').$this->numero_comprobante;
    }
}
