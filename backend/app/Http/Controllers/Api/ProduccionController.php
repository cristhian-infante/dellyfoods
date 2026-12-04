<?php

namespace App\Http\Controllers\Api;

use App\Enums\EstadoProduccion;
use App\Enums\Turno;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\ProduccionRequest;
use App\Http\Resources\ProduccionResource;
use App\Models\Produccion;
use App\Services\ProduccionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ProduccionController extends Controller
{
    public function __construct(private readonly ProduccionService $producciones) {}

    /** Órdenes de producción, más recientes primero. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $filtros = $request->validate([
            'sucursal_id' => ['nullable', 'integer'],
            'estado' => ['nullable', Rule::enum(EstadoProduccion::class)],
            'turno' => ['nullable', Rule::enum(Turno::class)],
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date', 'after_or_equal:desde'],
            'q' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $sucursalId = $request->user()->resolverSucursalId($filtros['sucursal_id'] ?? null);
        $q = trim((string) ($filtros['q'] ?? ''));

        $producciones = Produccion::query()
            ->with(['sucursal:id,nombre', 'usuario:id,name,apellido', 'detalles.producto:id,nombre,sku,unidad'])
            ->when($sucursalId, fn ($query, $id) => $query->where('sucursal_id', $id))
            ->when($filtros['estado'] ?? null, fn ($query, $estado) => $query->where('estado', $estado))
            ->when($filtros['turno'] ?? null, fn ($query, $turno) => $query->where('turno', $turno))
            ->when($filtros['desde'] ?? null, fn ($query, $d) => $query->whereDate('fecha_produccion', '>=', $d))
            ->when($filtros['hasta'] ?? null, fn ($query, $d) => $query->whereDate('fecha_produccion', '<=', $d))
            ->when($q !== '', fn ($query) => $query->whereHas('detalles.producto', fn ($p) => $p->whereLike('nombre', "%{$q}%")))
            ->orderByDesc('fecha_produccion')
            ->orderByDesc('id')
            ->paginate($filtros['per_page'] ?? 20)
            ->withQueryString();

        return ProduccionResource::collection($producciones);
    }

    public function show(Request $request, Produccion $produccion): ProduccionResource
    {
        $this->autorizarSucursal($request, $produccion);

        return new ProduccionResource($this->cargarDetalle($produccion));
    }

    /** Crea la orden como borrador (no mueve stock). */
    public function store(ProduccionRequest $request): JsonResponse
    {
        $datos = $request->validated();
        $user = $request->user();
        $sucursalId = $user->resolverSucursalId($datos['sucursal_id'] ?? null)
            ?? throw ValidationException::withMessages(['sucursal_id' => 'Elige la sucursal donde se produce.']);

        $produccion = $this->producciones->guardarBorrador($user, $sucursalId, $datos);

        return (new ProduccionResource($this->cargarDetalle($produccion)))->response()->setStatusCode(201);
    }

    /** Edita un borrador. */
    public function update(ProduccionRequest $request, Produccion $produccion): ProduccionResource
    {
        $this->autorizarSucursal($request, $produccion);
        $produccion = $this->producciones->guardarBorrador(
            $request->user(), $produccion->sucursal_id, $request->validated(), $produccion,
        );

        return new ProduccionResource($this->cargarDetalle($produccion));
    }

    /** Guarda las cantidades finales del borrador y mueve el stock. */
    public function completar(ProduccionRequest $request, Produccion $produccion): ProduccionResource
    {
        $this->autorizarSucursal($request, $produccion);
        $produccion = $this->producciones->completar($produccion, $request->user(), $request->validated());

        return new ProduccionResource($this->cargarDetalle($produccion));
    }

    public function anular(Request $request, Produccion $produccion): ProduccionResource
    {
        $this->autorizarSucursal($request, $produccion);
        $datos = $request->validate(['motivo' => ['required', 'string', 'min:3', 'max:255']]);

        $produccion = $this->producciones->anular($produccion, $request->user(), trim($datos['motivo']));

        return new ProduccionResource($this->cargarDetalle($produccion));
    }

    private function autorizarSucursal(Request $request, Produccion $produccion): void
    {
        abort_unless(
            $request->user()->puedeOperarEnSucursal($produccion->sucursal_id),
            403,
            'Esta producción es de otra sucursal.',
        );
    }

    private function cargarDetalle(Produccion $produccion): Produccion
    {
        return $produccion->load([
            'sucursal:id,nombre',
            'usuario:id,name,apellido',
            'completadaPor:id,name,apellido',
            'anuladaPor:id,name,apellido',
            'detalles.producto:id,nombre,sku,unidad',
            'detalles.receta:id,nombre',
            'detalles.consumos.insumo:id,nombre,unidad,contenido_cantidad,contenido_unidad',
        ]);
    }
}
