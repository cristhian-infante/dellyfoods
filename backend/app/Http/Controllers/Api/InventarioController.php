<?php

namespace App\Http\Controllers\Api;

use App\Enums\MotivoMovimientoInventario;
use App\Enums\TipoMovimientoInventario;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\AjusteStockRequest;
use App\Http\Requests\Api\MovimientoIndexRequest;
use App\Http\Resources\MovimientoInventarioResource;
use App\Models\Producto;
use App\Services\InventarioService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

/** Kardex y ajustes manuales de stock de un producto. */
class InventarioController extends Controller
{
    public function __construct(private readonly InventarioService $inventario) {}

    /** Historial de movimientos (más recientes primero). */
    public function movimientos(MovimientoIndexRequest $request, Producto $producto): AnonymousResourceCollection
    {
        $filtros = $request->validated();
        $sucursalId = $request->user()->resolverSucursalId($filtros['sucursal_id'] ?? null);

        $movimientos = $producto->movimientos()
            ->with(['sucursal:id,nombre', 'usuario:id,name,apellido'])
            ->when($sucursalId, fn ($q, $id) => $q->where('sucursal_id', $id))
            ->latest('id')
            ->paginate($filtros['per_page'] ?? 20)
            ->withQueryString();

        return MovimientoInventarioResource::collection($movimientos);
    }

    /** Inventario inicial, merma o ajuste manual. */
    public function ajustar(AjusteStockRequest $request, Producto $producto): JsonResponse
    {
        if (! $producto->activo) {
            throw ValidationException::withMessages([
                'producto' => 'No se puede ajustar el stock de un producto inactivo.',
            ]);
        }

        $datos = $request->validated();
        $user = $request->user();

        $movimiento = $this->inventario->registrarMovimiento(
            sucursalId: $user->resolverSucursalId($datos['sucursal_id'] ?? null),
            productoId: $producto->id,
            usuario: $user,
            tipo: TipoMovimientoInventario::from($datos['tipo']),
            motivo: MotivoMovimientoInventario::from($datos['motivo']),
            cantidad: (float) $datos['cantidad'],
            costoUnitario: isset($datos['costo_unitario']) ? (float) $datos['costo_unitario'] : null,
            observaciones: $datos['observaciones'] ?? null,
        );

        return (new MovimientoInventarioResource($movimiento->load(['sucursal:id,nombre', 'usuario:id,name,apellido'])))
            ->response()
            ->setStatusCode(201);
    }
}
