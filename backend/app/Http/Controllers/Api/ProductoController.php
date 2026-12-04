<?php

namespace App\Http\Controllers\Api;

use App\Enums\TipoProducto;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\ProductoIndexRequest;
use App\Http\Requests\Api\ProductoRequest;
use App\Http\Resources\ProductoResource;
use App\Models\Producto;
use App\Models\Sucursal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Collection;

class ProductoController extends Controller
{
    /**
     * Listado paginado con stock. Un usuario con sucursal asignada ve el stock de la suya;
     * quien accede a todas ve el total o el de la sucursal que filtre.
     */
    public function index(ProductoIndexRequest $request): AnonymousResourceCollection
    {
        $filtros = $request->validated();
        $sucursalId = $request->user()->resolverSucursalId($filtros['sucursal_id'] ?? null);

        $productos = Producto::query()
            ->with('categoria:id,nombre')
            // En la vista de todas las sucursales se necesita el detalle para saber cuál está en falta.
            ->when(! $sucursalId, fn ($q) => $q->with('stocks.sucursal:id,nombre'))
            ->conStock($sucursalId)
            ->when($filtros['q'] ?? null, function ($query, string $termino) {
                $query->where(function ($sub) use ($termino) {
                    $sub->whereLike('nombre', "%{$termino}%")
                        ->orWhereLike('sku', "%{$termino}%")
                        ->orWhere('codigo_barras', $termino);
                });
            })
            ->when($filtros['ids'] ?? null, fn ($q, $ids) => $q->whereKey($ids))
            ->when($filtros['categoria_id'] ?? null, fn ($q, $id) => $q->where('categoria_id', $id))
            ->when($filtros['tipo'] ?? null, fn ($q, $tipo) => $q->where('tipo', $tipo))
            ->when(
                $filtros['estado'] ?? 'activos',
                fn ($q, $estado) => match ($estado) {
                    'activos' => $q->where('activo', true),
                    'inactivos' => $q->where('activo', false),
                    default => $q,
                }
            )
            ->when($request->boolean('bajo_stock'), fn ($q) => $q->bajoStock($sucursalId))
            ->when($request->boolean('vendible'), fn ($q) => $q->where('tipo', '!=', TipoProducto::Insumo->value))
            ->orderBy('nombre')
            ->paginate($filtros['per_page'] ?? 20)
            ->withQueryString();

        if (! $sucursalId) {
            $this->marcarSucursalesBajoStock($productos->getCollection());
        }

        return ProductoResource::collection($productos)->additional([
            'meta' => ['sucursal_id' => $sucursalId],
        ]);
    }

    /**
     * Búsqueda exacta por código de barras o SKU (pistola o cámara del punto de venta).
     * Devuelve el producto activo con el stock de la sucursal; 404 si no existe.
     */
    public function porCodigo(Request $request, string $codigo): ProductoResource
    {
        $request->validate(['sucursal_id' => ['nullable', 'integer', 'exists:sucursales,id']]);
        $sucursalId = $request->user()->resolverSucursalId($request->integer('sucursal_id') ?: null);
        $codigo = trim($codigo);

        $producto = Producto::query()
            ->with('categoria:id,nombre')
            ->conStock($sucursalId)
            ->where('activo', true)
            ->where(fn ($q) => $q->where('codigo_barras', $codigo)->orWhere('sku', mb_strtoupper($codigo)))
            // Si un código de barras coincide con el SKU de otro producto, gana el código de barras.
            ->orderByRaw('CASE WHEN codigo_barras = ? THEN 0 ELSE 1 END', [$codigo])
            ->first();

        abort_unless($producto, 404, "No hay un producto activo con el código {$codigo}.");

        return new ProductoResource($producto);
    }

    /** Detalle con el stock de cada sucursal visible para el usuario. */
    public function show(Request $request, Producto $producto): ProductoResource
    {
        $sucursalPropia = $request->user()->resolverSucursalId(null);

        $producto->load([
            'categoria:id,nombre',
            'stocks' => fn ($q) => $q->with('sucursal:id,nombre')
                ->when($sucursalPropia, fn ($q, $id) => $q->where('sucursal_id', $id)),
        ]);

        if (! $sucursalPropia) {
            $this->marcarSucursalesBajoStock(collect([$producto]));
        }

        return new ProductoResource($producto);
    }

    /**
     * Vista de todas las sucursales: el mínimo aplica a cada sucursal, así que se anota
     * en qué sucursales activas falta stock (lo usa ProductoResource para `bajo_stock`).
     *
     * @param  Collection<int, Producto>  $productos
     */
    private function marcarSucursalesBajoStock(Collection $productos): void
    {
        $sucursales = Sucursal::where('activo', true)->orderBy('codigo')->get(['id', 'nombre']);

        $productos->each(fn (Producto $p) => $p->setAttribute(
            'sucursales_bajo_stock',
            $p->sucursalesBajoStock($sucursales)
        ));
    }

    public function store(ProductoRequest $request): JsonResponse
    {
        $producto = Producto::create($request->validated() + ['activo' => true]);

        return (new ProductoResource($producto->load('categoria:id,nombre')))
            ->response()
            ->setStatusCode(201);
    }

    public function update(ProductoRequest $request, Producto $producto): ProductoResource
    {
        $producto->update($request->validated());

        return new ProductoResource($producto->load('categoria:id,nombre'));
    }

    /** Activa o desactiva. Los productos no se eliminan para no romper el historial. */
    public function cambiarEstado(Request $request, Producto $producto): ProductoResource
    {
        $datos = $request->validate(['activo' => ['required', 'boolean']]);

        $producto->update(['activo' => $datos['activo']]);

        return new ProductoResource($producto->load('categoria:id,nombre'));
    }
}
