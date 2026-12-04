<?php

namespace App\Http\Resources;

use App\Models\Producto;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Producto */
class ProductoResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $stock = $this->stockCalculado();
        $reservado = array_key_exists('stock_reservado', $this->resource->getAttributes())
            ? (float) $this->resource->getAttribute('stock_reservado')
            : null;
        $stockMinimo = (float) $this->stock_minimo;
        /** @var list<string>|null $sucursalesBajoStock */
        $sucursalesBajoStock = $this->resource->getAttribute('sucursales_bajo_stock');

        return [
            'id' => $this->id,
            'sku' => $this->sku,
            'codigo_barras' => $this->codigo_barras,
            'nombre' => $this->nombre,
            'descripcion' => $this->descripcion,
            'categoria_id' => $this->categoria_id,
            'categoria' => $this->whenLoaded('categoria', fn () => [
                'id' => $this->categoria->id,
                'nombre' => $this->categoria->nombre,
            ]),
            'tipo' => $this->tipo,
            'unidad' => $this->unidad,
            // 1 unidad = contenido_cantidad contenido_unidad (ej. 1 saco = 50 kg); null si no aplica.
            'contenido_cantidad' => $this->contenido_cantidad !== null ? (float) $this->contenido_cantidad : null,
            'contenido_unidad' => $this->contenido_unidad,
            'afectacion_igv' => $this->afectacion_igv,
            'precio_venta' => (float) $this->precio_venta,
            'precio_costo' => (float) $this->precio_costo,
            'stock_minimo' => $stockMinimo,
            'stock' => $stock,
            // Comprometido en pedidos por cobrar; disponible = lo que aún se puede pedir.
            'stock_reservado' => $this->when($reservado !== null, $reservado),
            'stock_disponible' => $this->when($reservado !== null && $stock !== null, fn () => round($stock - $reservado, 3)),
            // Mismo criterio que Producto::scopeBajoStock(): stock <= mínimo (y mínimo > 0), por
            // sucursal. En la vista de todas las sucursales el controlador anota cuáles faltan.
            'bajo_stock' => $sucursalesBajoStock !== null
                ? $sucursalesBajoStock !== []
                : $stock !== null && $stockMinimo > 0 && $stock <= $stockMinimo,
            'sucursales_bajo_stock' => $this->when($sucursalesBajoStock !== null, $sucursalesBajoStock),
            'activo' => (bool) $this->activo,
            'stocks' => $this->whenLoaded('stocks', fn () => $this->stocks->map(fn ($s) => [
                'sucursal_id' => $s->sucursal_id,
                'sucursal' => $s->sucursal?->nombre,
                'cantidad' => (float) $s->cantidad,
            ])->values()),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }

    /**
     * Stock que corresponde mostrar: la columna `stock` del scope conStock() si existe,
     * o la suma de los stocks cargados. Null si no se pidió el stock.
     */
    private function stockCalculado(): ?float
    {
        if (array_key_exists('stock', $this->resource->getAttributes())) {
            return (float) $this->resource->getAttribute('stock');
        }

        if ($this->resource->relationLoaded('stocks')) {
            return (float) $this->stocks->sum(fn ($s) => (float) $s->cantidad);
        }

        return null;
    }
}
