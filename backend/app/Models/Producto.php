<?php

namespace App\Models;

use App\Enums\AfectacionIgv;
use App\Enums\EstadoVenta;
use App\Enums\TipoProducto;
use App\Enums\UnidadMedida;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class Producto extends Model
{
    use HasFactory;

    protected $table = 'productos';

    protected $fillable = [
        'categoria_id',
        'sku',
        'codigo_barras',
        'nombre',
        'descripcion',
        'tipo',
        'unidad',
        'contenido_cantidad',
        'contenido_unidad',
        'afectacion_igv',
        'precio_venta',
        'precio_costo',
        'stock_minimo',
        'activo',
    ];

    protected function casts(): array
    {
        return [
            'tipo' => TipoProducto::class,
            'unidad' => UnidadMedida::class,
            'afectacion_igv' => AfectacionIgv::class,
            'precio_venta' => 'decimal:2',
            'precio_costo' => 'decimal:4',
            'stock_minimo' => 'decimal:3',
            'contenido_cantidad' => 'decimal:3',
            'activo' => 'boolean',
        ];
    }

    public function categoria(): BelongsTo
    {
        return $this->belongsTo(Categoria::class);
    }

    /** Saldo por sucursal. */
    public function stocks(): HasMany
    {
        return $this->hasMany(StockSucursal::class);
    }

    public function movimientos(): HasMany
    {
        return $this->hasMany(MovimientoInventario::class);
    }

    /**
     * Agrega la columna `stock` (en la sucursal indicada, o total si es null).
     */
    public function scopeConStock(Builder $query, ?int $sucursalId = null): Builder
    {
        return $query->addSelect([
            'stock' => self::subconsultaStock($sucursalId),
            'stock_reservado' => self::subconsultaReservado($sucursalId),
        ]);
    }

    /**
     * Cantidad comprometida en pedidos por cobrar de la sucursal, por producto.
     * El stock se descuenta al cobrar; mientras tanto ese stock no está disponible para otro pedido.
     *
     * @param  iterable<int>  $productoIds
     * @return Collection<int, float>
     */
    public static function reservadoEnPedidos(int $sucursalId, iterable $productoIds): Collection
    {
        return DB::table('detalle_ventas')
            ->join('ventas', 'ventas.id', '=', 'detalle_ventas.venta_id')
            ->where('ventas.sucursal_id', $sucursalId)
            ->where('ventas.estado', EstadoVenta::PendienteCobro->value)
            ->whereIn('detalle_ventas.producto_id', collect($productoIds)->all())
            ->groupBy('detalle_ventas.producto_id')
            ->selectRaw('detalle_ventas.producto_id, SUM(detalle_ventas.cantidad) as reservado')
            ->pluck('reservado', 'producto_id')
            ->map(fn ($v) => (float) $v);
    }

    /**
     * Productos que llegaron al stock mínimo (stock <= mínimo). El mínimo es el mismo
     * para todas las sucursales y se compara con el stock de cada una:
     * - con sucursal: se compara el stock de esa sucursal;
     * - sin sucursal (vista de todas): basta con que una sucursal activa haya llegado al mínimo.
     * Con mínimo 0 nunca se alerta.
     */
    public function scopeBajoStock(Builder $query, ?int $sucursalId = null): Builder
    {
        $query->where('productos.stock_minimo', '>', 0);

        if ($sucursalId) {
            return $query->where(self::subconsultaStock($sucursalId), '<=', DB::raw('productos.stock_minimo'));
        }

        return $query->whereExists(
            DB::table('sucursales')
                ->selectRaw('1')
                ->where('sucursales.activo', true)
                ->whereRaw(
                    'COALESCE((SELECT SUM(ss.cantidad) FROM stock_sucursales ss'
                    .' WHERE ss.producto_id = productos.id AND ss.sucursal_id = sucursales.id), 0)'
                    .' <= productos.stock_minimo'
                )
        );
    }

    /**
     * Sucursales (de la lista dada) donde este producto llegó al mínimo (stock <= mínimo).
     * Requiere la relación `stocks` cargada; una sucursal sin fila de stock cuenta como 0.
     *
     * @param  Collection<int, Sucursal>  $sucursales
     * @return list<string>
     */
    public function sucursalesBajoStock(Collection $sucursales): array
    {
        $minimo = (float) $this->stock_minimo;
        if ($minimo <= 0) {
            return [];
        }

        return $sucursales
            ->filter(fn (Sucursal $s) => (float) ($this->stocks->firstWhere('sucursal_id', $s->id)?->cantidad ?? 0) <= $minimo)
            ->pluck('nombre')
            ->values()
            ->all();
    }

    /** Lo comprometido en pedidos por cobrar (ver reservadoEnPedidos()). */
    private static function subconsultaReservado(?int $sucursalId): \Illuminate\Database\Query\Builder
    {
        return DB::table('detalle_ventas')
            ->join('ventas', 'ventas.id', '=', 'detalle_ventas.venta_id')
            ->selectRaw('COALESCE(SUM(detalle_ventas.cantidad), 0)')
            ->whereColumn('detalle_ventas.producto_id', 'productos.id')
            ->where('ventas.estado', EstadoVenta::PendienteCobro->value)
            ->when($sucursalId, fn ($q) => $q->where('ventas.sucursal_id', $sucursalId));
    }

    private static function subconsultaStock(?int $sucursalId): \Illuminate\Database\Query\Builder
    {
        return DB::table('stock_sucursales')
            ->selectRaw('COALESCE(SUM(cantidad), 0)')
            ->whereColumn('stock_sucursales.producto_id', 'productos.id')
            ->when($sucursalId, fn ($q) => $q->where('stock_sucursales.sucursal_id', $sucursalId));
    }
}
