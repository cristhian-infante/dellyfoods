<?php

namespace App\Http\Controllers\Api;

use App\Enums\CategoriaGasto;
use App\Enums\MetodoPago;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\GastoRequest;
use App\Http\Resources\GastoResource;
use App\Models\Gasto;
use App\Services\GastoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class GastoController extends Controller
{
    public function __construct(private readonly GastoService $gastos) {}

    /**
     * Gastos de la sucursal, más recientes primero. Incluye el resumen del periodo filtrado
     * (solo gastos vigentes): total y total por categoría.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $filtros = $request->validate([
            'sucursal_id' => ['nullable', 'integer'],
            'categoria' => ['nullable', Rule::enum(CategoriaGasto::class)],
            'metodo_pago' => ['nullable', Rule::enum(MetodoPago::class)],
            'estado' => ['nullable', 'in:vigentes,anulados,todos'],
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date', 'after_or_equal:desde'],
            'q' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $sucursalId = $request->user()->resolverSucursalId($filtros['sucursal_id'] ?? null);
        $q = trim((string) ($filtros['q'] ?? ''));
        $estado = $filtros['estado'] ?? 'vigentes';

        // Filtros del periodo (sin estado ni categoría): base del resumen.
        $periodo = Gasto::query()
            ->when($sucursalId, fn ($query, $id) => $query->where('sucursal_id', $id))
            ->when($filtros['desde'] ?? null, fn ($query, $d) => $query->whereDate('fecha_gasto', '>=', $d))
            ->when($filtros['hasta'] ?? null, fn ($query, $d) => $query->whereDate('fecha_gasto', '<=', $d));

        $gastos = (clone $periodo)
            ->with(['sucursal:id,nombre', 'usuario:id,name,apellido', 'anuladoPor:id,name,apellido'])
            ->when($estado === 'vigentes', fn ($query) => $query->vigentes())
            ->when($estado === 'anulados', fn ($query) => $query->whereNotNull('anulado_en'))
            ->when($filtros['categoria'] ?? null, fn ($query, $c) => $query->where('categoria', $c))
            ->when($filtros['metodo_pago'] ?? null, fn ($query, $m) => $query->where('metodo_pago', $m))
            ->when($q !== '', fn ($query) => $query->where(fn ($sub) => $sub
                ->whereLike('descripcion', "%{$q}%")
                ->orWhereLike('numero_comprobante', "%{$q}%")))
            ->orderByDesc('fecha_gasto')
            ->orderByDesc('id')
            ->paginate($filtros['per_page'] ?? 20)
            ->withQueryString();

        $porCategoria = (clone $periodo)->vigentes()
            ->selectRaw('categoria, SUM(monto) as total, COUNT(*) as cantidad')
            ->groupBy('categoria')
            ->get()
            ->map(fn ($fila) => [
                'categoria' => $fila->categoria,
                'total' => round((float) $fila->total, 2),
                'cantidad' => (int) $fila->cantidad,
            ])
            ->sortByDesc('total')
            ->values();

        return GastoResource::collection($gastos)->additional([
            'resumen' => [
                'total' => round((float) $porCategoria->sum('total'), 2),
                'cantidad' => (int) $porCategoria->sum('cantidad'),
                'por_categoria' => $porCategoria,
            ],
        ]);
    }

    public function store(GastoRequest $request): JsonResponse
    {
        $datos = $request->validated();
        $user = $request->user();
        $sucursalId = $user->resolverSucursalId($datos['sucursal_id'] ?? null)
            ?? throw ValidationException::withMessages(['sucursal_id' => 'Elige la sucursal del gasto.']);

        $gasto = $this->gastos->registrar($user, $sucursalId, $datos);

        return (new GastoResource($this->cargar($gasto)))->response()->setStatusCode(201);
    }

    public function anular(Request $request, Gasto $gasto): GastoResource
    {
        abort_unless($request->user()->puedeOperarEnSucursal($gasto->sucursal_id), 403, 'Este gasto es de otra sucursal.');
        $datos = $request->validate(['motivo' => ['required', 'string', 'min:3', 'max:255']]);

        $gasto = $this->gastos->anular($gasto, $request->user(), trim($datos['motivo']));

        return new GastoResource($this->cargar($gasto));
    }

    private function cargar(Gasto $gasto): Gasto
    {
        return $gasto->load(['sucursal:id,nombre', 'usuario:id,name,apellido', 'anuladoPor:id,name,apellido']);
    }
}
