<?php

namespace App\Http\Controllers\Api;

use App\Enums\Turno;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\AbrirCajaRequest;
use App\Http\Requests\Api\CerrarCajaRequest;
use App\Http\Resources\SesionCajaResource;
use App\Models\SesionCaja;
use App\Services\CajaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

/** Caja por turno: apertura, estado actual, cierre con arqueo e historial. */
class CajaController extends Controller
{
    public function __construct(private readonly CajaService $caja) {}

    /** Caja abierta de la sucursal (o `data: null` si no hay). */
    public function actual(Request $request): JsonResponse
    {
        $request->validate(['sucursal_id' => ['nullable', 'integer', 'exists:sucursales,id']]);
        $sucursalId = $request->user()->resolverSucursalId($request->integer('sucursal_id') ?: null)
            ?? throw ValidationException::withMessages(['sucursal_id' => 'Selecciona una sucursal.']);

        $sesion = $this->caja->sesionAbierta($sucursalId);

        return response()->json([
            'data' => $sesion ? $this->detalle($sesion)->resolve($request) : null,
        ]);
    }

    public function abrir(AbrirCajaRequest $request): JsonResponse
    {
        $datos = $request->validated();
        $user = $request->user();

        $sesion = $this->caja->abrir(
            $user,
            $user->resolverSucursalId($datos['sucursal_id'] ?? null),
            Turno::from($datos['turno']),
            (float) $datos['monto_inicial'],
            $datos['observaciones'] ?? null,
        );

        return $this->detalle($sesion)->response()->setStatusCode(201);
    }

    public function cerrar(CerrarCajaRequest $request, SesionCaja $sesion): SesionCajaResource
    {
        $this->autorizarSucursal($request, $sesion);
        $datos = $request->validated();

        $sesion = $this->caja->cerrar($sesion, $request->user(), $datos['declarados'], $datos['observaciones'] ?? null);

        return $this->detalle($sesion);
    }

    /** Historial de cajas (más recientes primero). */
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate([
            'sucursal_id' => ['nullable', 'integer', 'exists:sucursales,id'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $sucursalId = $request->user()->resolverSucursalId($request->integer('sucursal_id') ?: null);

        $sesiones = SesionCaja::query()
            ->with(['sucursal:id,nombre', 'usuario:id,name,apellido', 'cerradaPor:id,name,apellido'])
            ->when($sucursalId, fn ($q, $id) => $q->where('sucursal_id', $id))
            ->latest('abierta_en')
            ->paginate($request->integer('per_page') ?: 20)
            ->withQueryString();

        return SesionCajaResource::collection($sesiones);
    }

    public function show(Request $request, SesionCaja $sesion): SesionCajaResource
    {
        $this->autorizarSucursal($request, $sesion);

        return $this->detalle($sesion);
    }

    private function detalle(SesionCaja $sesion): SesionCajaResource
    {
        $sesion->load([
            'sucursal:id,nombre',
            'usuario:id,name,apellido',
            'cerradaPor:id,name,apellido',
            'arqueos',
            'movimientos' => fn ($q) => $q->with('usuario:id,name,apellido')->latest('id'),
        ]);

        return (new SesionCajaResource($sesion))->withResumen($this->caja->resumen($sesion));
    }

    private function autorizarSucursal(Request $request, SesionCaja $sesion): void
    {
        abort_unless($request->user()->puedeOperarEnSucursal($sesion->sucursal_id), 403, 'Esta caja es de otra sucursal.');
    }
}
