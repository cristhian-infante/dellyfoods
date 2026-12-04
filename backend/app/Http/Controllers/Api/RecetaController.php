<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\RecetaRequest;
use App\Http\Resources\RecetaResource;
use App\Models\Receta;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

/** Recetas de producción (iguales para todas las sucursales). */
class RecetaController extends Controller
{
    private const RELACIONES = ['producto:id,nombre,sku,unidad', 'detalles.insumo:id,nombre,sku,unidad,contenido_cantidad,contenido_unidad,precio_costo'];

    public function index(Request $request): AnonymousResourceCollection
    {
        $filtros = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'producto_id' => ['nullable', 'integer'],
            'estado' => ['nullable', 'in:activos,inactivos,todos'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:200'],
        ]);
        $q = trim((string) ($filtros['q'] ?? ''));
        $estado = $filtros['estado'] ?? 'activos';

        $recetas = Receta::with(self::RELACIONES)
            ->when($estado !== 'todos', fn ($query) => $query->where('activo', $estado === 'activos'))
            ->when($filtros['producto_id'] ?? null, fn ($query, $id) => $query->where('producto_id', $id))
            ->when($q !== '', fn ($query) => $query->where(fn ($sub) => $sub
                ->whereLike('nombre', "%{$q}%")
                ->orWhereHas('producto', fn ($p) => $p->whereLike('nombre', "%{$q}%")->orWhereLike('sku', "%{$q}%"))))
            ->orderBy('nombre')
            ->paginate($filtros['per_page'] ?? 20)
            ->withQueryString();

        return RecetaResource::collection($recetas);
    }

    public function show(Receta $receta): RecetaResource
    {
        return new RecetaResource($receta->load(self::RELACIONES));
    }

    public function store(RecetaRequest $request): JsonResponse
    {
        $receta = DB::transaction(function () use ($request) {
            $datos = $request->validated();
            $receta = Receta::create($this->cabecera($datos) + ['activo' => $datos['activo'] ?? true]);
            $receta->detalles()->createMany($this->insumos($datos));

            return $receta;
        });

        return (new RecetaResource($receta->load(self::RELACIONES)))->response()->setStatusCode(201);
    }

    public function update(RecetaRequest $request, Receta $receta): RecetaResource
    {
        DB::transaction(function () use ($request, $receta) {
            $datos = $request->validated();
            $receta->fill($this->cabecera($datos) + (isset($datos['activo']) ? ['activo' => $datos['activo']] : []))->save();
            // Cambiar la receta no altera producciones pasadas: guardan su propio consumo.
            $receta->detalles()->delete();
            $receta->detalles()->createMany($this->insumos($datos));
        });

        return new RecetaResource($receta->load(self::RELACIONES));
    }

    public function cambiarEstado(Request $request, Receta $receta): RecetaResource
    {
        $datos = $request->validate(['activo' => ['required', 'boolean']]);
        $receta->update(['activo' => $datos['activo']]);

        return new RecetaResource($receta->load(self::RELACIONES));
    }

    /** @param array<string, mixed> $datos */
    private function cabecera(array $datos): array
    {
        return [
            'producto_id' => $datos['producto_id'],
            'nombre' => $datos['nombre'],
            'descripcion' => $datos['descripcion'] ?? null,
            'cantidad_rendimiento' => round((float) $datos['cantidad_rendimiento'], 3),
        ];
    }

    /** @param array<string, mixed> $datos */
    private function insumos(array $datos): array
    {
        return array_map(fn ($i) => [
            'insumo_producto_id' => $i['insumo_producto_id'],
            'cantidad' => round((float) $i['cantidad'], 4),
        ], $datos['insumos']);
    }
}
