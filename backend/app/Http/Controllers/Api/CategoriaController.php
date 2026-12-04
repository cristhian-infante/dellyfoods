<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\CategoriaRequest;
use App\Http\Resources\CategoriaResource;
use App\Models\Categoria;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class CategoriaController extends Controller
{
    /** Categorías activas (o todas con ?todas=1), con su cantidad de productos. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $categorias = Categoria::query()
            ->withCount('productos')
            ->unless($request->boolean('todas'), fn ($q) => $q->where('activo', true))
            ->orderBy('nombre')
            ->get();

        return CategoriaResource::collection($categorias);
    }

    public function store(CategoriaRequest $request): JsonResponse
    {
        $categoria = Categoria::create($request->validated() + ['activo' => true]);

        return (new CategoriaResource($categoria))->response()->setStatusCode(201);
    }

    public function update(CategoriaRequest $request, Categoria $categoria): CategoriaResource
    {
        $categoria->update($request->validated());

        return new CategoriaResource($categoria);
    }

    /**
     * Solo se elimina si no tiene productos (ni activos ni inactivos): los productos y su
     * historial de ventas la referencian. Si tiene, se debe desactivar (PUT con activo=false).
     */
    public function destroy(Categoria $categoria): JsonResponse
    {
        $productos = $categoria->productos()->count();
        if ($productos > 0) {
            return response()->json([
                'message' => "La categoría \"{$categoria->nombre}\" tiene {$productos} producto(s). Desactívala en lugar de eliminarla.",
            ], 409);
        }

        $categoria->delete();

        return response()->json(null, 204);
    }
}
