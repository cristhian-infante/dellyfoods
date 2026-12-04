<?php

namespace App\Http\Controllers\Api;

use App\Enums\EstadoCompra;
use App\Enums\MetodoPago;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\CompraRequest;
use App\Http\Resources\CompraResource;
use App\Models\Compra;
use App\Services\CompraService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CompraController extends Controller
{
    public function __construct(private readonly CompraService $compras) {}

    /**
     * Listado paginado, más reciente primero. `por_pagar=1`: créditos pendientes.
     * Incluye un resumen de lo que se debe (en la sucursal visible).
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $filtros = $request->validate([
            'sucursal_id' => ['nullable', 'integer'],
            'proveedor_id' => ['nullable', 'integer'],
            'estado' => ['nullable', Rule::enum(EstadoCompra::class)],
            'por_pagar' => ['nullable', 'boolean'],
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date', 'after_or_equal:desde'],
            'q' => ['nullable', 'string', 'max:50'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $sucursalId = $request->user()->resolverSucursalId($filtros['sucursal_id'] ?? null);
        $q = trim((string) ($filtros['q'] ?? ''));

        $base = Compra::query()->when($sucursalId, fn ($query, $id) => $query->where('sucursal_id', $id));

        $compras = (clone $base)
            ->with(['sucursal:id,nombre', 'proveedor:id,nombre,tipo_documento,numero_documento', 'usuario:id,name,apellido'])
            ->withCount('detalles')
            ->when($filtros['proveedor_id'] ?? null, fn ($query, $id) => $query->where('proveedor_id', $id))
            ->when($filtros['estado'] ?? null, fn ($query, $estado) => $query->where('estado', $estado))
            ->when($request->boolean('por_pagar'), fn ($query) => $query->porPagar())
            ->when($filtros['desde'] ?? null, fn ($query, $d) => $query->whereDate('fecha_compra', '>=', $d))
            ->when($filtros['hasta'] ?? null, fn ($query, $d) => $query->whereDate('fecha_compra', '<=', $d))
            ->when($q !== '', fn ($query) => $query->where(fn ($sub) => $sub
                ->whereLike('numero_comprobante', "%{$q}%")
                ->orWhereHas('proveedor', fn ($p) => $p->whereLike('nombre', "%{$q}%")->orWhere('numero_documento', $q))))
            ->orderByDesc('fecha_compra')
            ->orderByDesc('id')
            ->paginate($filtros['per_page'] ?? 20)
            ->withQueryString();

        $porPagar = (clone $base)->porPagar();

        return CompraResource::collection($compras)->additional([
            'resumen' => [
                'por_pagar_cantidad' => (clone $porPagar)->count(),
                'por_pagar_total' => round((float) (clone $porPagar)->sum('total'), 2),
                'vencidas_cantidad' => (clone $porPagar)->whereDate('fecha_vencimiento', '<', now()->toDateString())->count(),
            ],
        ]);
    }

    public function show(Request $request, Compra $compra): CompraResource
    {
        $this->autorizarSucursal($request, $compra);

        return new CompraResource($this->cargarDetalle($compra));
    }

    public function store(CompraRequest $request): JsonResponse
    {
        $datos = $request->validated();
        $user = $request->user();
        $sucursalId = $user->resolverSucursalId($datos['sucursal_id'] ?? null)
            ?? throw ValidationException::withMessages(['sucursal_id' => 'Elige la sucursal donde entra la mercadería.']);

        $compra = $this->compras->registrar($user, $sucursalId, $datos);

        return (new CompraResource($this->cargarDetalle($compra)))->response()->setStatusCode(201);
    }

    /** Marca como pagada una compra a crédito. */
    public function pagar(Request $request, Compra $compra): CompraResource
    {
        $this->autorizarSucursal($request, $compra);
        $datos = $request->validate([
            'metodo_pago' => ['required', Rule::enum(MetodoPago::class)],
            'pagado_desde_caja' => ['sometimes', 'boolean'],
        ]);

        $compra = $this->compras->pagar(
            $compra, $request->user(), MetodoPago::from($datos['metodo_pago']), (bool) ($datos['pagado_desde_caja'] ?? false),
        );

        return new CompraResource($this->cargarDetalle($compra));
    }

    public function anular(Request $request, Compra $compra): CompraResource
    {
        $this->autorizarSucursal($request, $compra);
        $datos = $request->validate(['motivo' => ['required', 'string', 'min:3', 'max:255']]);

        $compra = $this->compras->anular($compra, $request->user(), trim($datos['motivo']));

        return new CompraResource($this->cargarDetalle($compra));
    }

    private function autorizarSucursal(Request $request, Compra $compra): void
    {
        abort_unless($request->user()->puedeOperarEnSucursal($compra->sucursal_id), 403, 'Esta compra es de otra sucursal.');
    }

    private function cargarDetalle(Compra $compra): Compra
    {
        return $compra->load([
            'sucursal:id,nombre',
            'proveedor:id,nombre,tipo_documento,numero_documento',
            'usuario:id,name,apellido',
            'pagadaPor:id,name,apellido',
            'anuladaPor:id,name,apellido',
            'detalles.producto:id,nombre,sku,unidad',
        ]);
    }
}
