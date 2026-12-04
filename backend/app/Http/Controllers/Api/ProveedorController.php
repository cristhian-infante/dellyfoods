<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\ProveedorRequest;
use App\Http\Resources\ProveedorResource;
use App\Models\Proveedor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ProveedorController extends Controller
{
    /** Listado paginado; `q` busca por nombre, documento o contacto. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $filtros = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'estado' => ['nullable', 'in:activos,inactivos,todos'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $q = trim((string) ($filtros['q'] ?? ''));
        $estado = $filtros['estado'] ?? 'activos';

        $proveedores = Proveedor::query()
            ->withCount('compras')
            ->when($estado !== 'todos', fn ($query) => $query->where('activo', $estado === 'activos'))
            ->when($q !== '', fn ($query) => $query->where(fn ($sub) => $sub
                ->whereLike('nombre', "%{$q}%")
                ->orWhereLike('numero_documento', "{$q}%")
                ->orWhereLike('contacto', "%{$q}%")))
            ->orderBy('nombre')
            ->paginate($filtros['per_page'] ?? 20)
            ->withQueryString();

        return ProveedorResource::collection($proveedores);
    }

    public function store(ProveedorRequest $request): JsonResponse
    {
        $proveedor = Proveedor::create($request->validated() + ['activo' => true]);

        return (new ProveedorResource($proveedor))->response()->setStatusCode(201);
    }

    public function update(ProveedorRequest $request, Proveedor $proveedor): ProveedorResource
    {
        $proveedor->update($request->validated());

        return new ProveedorResource($proveedor->loadCount('compras'));
    }

    /** Los proveedores no se eliminan (sus compras los referencian): se desactivan. */
    public function cambiarEstado(Request $request, Proveedor $proveedor): ProveedorResource
    {
        $datos = $request->validate(['activo' => ['required', 'boolean']]);
        $proveedor->update(['activo' => $datos['activo']]);

        return new ProveedorResource($proveedor->loadCount('compras'));
    }
}
