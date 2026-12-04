<?php

namespace App\Http\Controllers\Api;

use App\Enums\EstadoVenta;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\CobrarVentaRequest;
use App\Http\Requests\Api\PedidoRequest;
use App\Http\Requests\Api\VentaIndexRequest;
use App\Http\Resources\VentaResource;
use App\Models\PagoVenta;
use App\Models\Venta;
use App\Services\VentaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** Pedidos (vendedor), cobro (cajero) y anulación de ventas. */
class VentaController extends Controller
{
    public function __construct(private readonly VentaService $ventas) {}

    public function index(VentaIndexRequest $request): AnonymousResourceCollection
    {
        $filtros = $request->validated();
        $user = $request->user();
        $sucursalId = $user->resolverSucursalId($filtros['sucursal_id'] ?? null);

        $ventas = Venta::query()
            ->with(['sucursal:id,nombre,direccion,telefono', 'vendedor:id,name,apellido', 'cajero:id,name,apellido'])
            ->withCount('detalles')
            ->when($sucursalId, fn ($q, $id) => $q->where('sucursal_id', $id))
            ->when($filtros['estado'] ?? null, fn ($q, $estado) => $q->where('estado', $estado))
            ->when($filtros['tipo_comprobante'] ?? null, fn ($q, $tipo) => $q->where('tipo_comprobante', $tipo))
            ->when($filtros['sesion_caja_id'] ?? null, fn ($q, $id) => $q->where('sesion_caja_id', $id))
            ->when($filtros['desde'] ?? null, fn ($q, $d) => $q->whereDate('created_at', '>=', $d))
            ->when($filtros['hasta'] ?? null, fn ($q, $h) => $q->whereDate('created_at', '<=', $h))
            ->when($request->boolean('mios'), fn ($q) => $q->where('vendedor_id', $user->id))
            ->when($filtros['q'] ?? null, function ($q, string $termino) {
                $q->where(function ($sub) use ($termino) {
                    $sub->whereLike('cliente_nombre', "%{$termino}%")
                        ->orWhere('cliente_doc_numero', $termino);
                    // "B001-23" o "23": busca por número de comprobante.
                    if (preg_match('/^(?:([A-Za-z]\d{3})-?)?(\d+)$/', $termino, $m)) {
                        $sub->orWhere(fn ($n) => $n
                            ->where('numero', (int) $m[2])
                            ->when($m[1] ?? null, fn ($s, $serie) => $s->where('serie', strtoupper($serie))));
                    }
                });
            })
            // Pendientes: el más antiguo primero (cola de cobro). Resto: lo más reciente primero.
            ->when(
                ($filtros['estado'] ?? null) === EstadoVenta::PendienteCobro->value,
                fn ($q) => $q->oldest('id'),
                fn ($q) => $q->latest('id'),
            )
            ->paginate($filtros['per_page'] ?? 20)
            ->withQueryString();

        return VentaResource::collection($ventas);
    }

    public function show(Request $request, Venta $venta): VentaResource
    {
        $this->autorizarSucursal($request, $venta);

        return new VentaResource($this->cargarDetalle($venta));
    }

    /** El vendedor arma el pedido; queda pendiente de cobro. */
    public function store(PedidoRequest $request): JsonResponse
    {
        $datos = $request->validated();
        $user = $request->user();

        $venta = $this->ventas->crearPedido(
            $user,
            $user->resolverSucursalId($datos['sucursal_id'] ?? null),
            $datos['items'],
            $datos['observaciones'] ?? null,
        );

        return (new VentaResource($this->cargarDetalle($venta)))->response()->setStatusCode(201);
    }

    public function cobrar(CobrarVentaRequest $request, Venta $venta): VentaResource
    {
        $this->autorizarSucursal($request, $venta);

        $venta = $this->ventas->cobrar($venta, $request->user(), $request->validated());

        return new VentaResource($this->cargarDetalle($venta));
    }

    /**
     * Anular requiere `ventas.anular`, salvo que sea un pedido pendiente
     * del propio vendedor (puede cancelar lo que armó mientras no se cobre).
     */
    public function anular(Request $request, Venta $venta): VentaResource
    {
        $this->autorizarSucursal($request, $venta);
        $user = $request->user();

        $esPedidoPropio = $venta->estado === EstadoVenta::PendienteCobro && $venta->vendedor_id === $user->id;
        abort_unless($esPedidoPropio || $user->can('ventas.anular'), 403, 'No tienes permiso para anular esta venta.');

        $datos = $request->validate(['motivo' => ['required', 'string', 'min:3', 'max:255']]);

        $venta = $this->ventas->anular($venta, $user, $datos['motivo']);

        return new VentaResource($this->cargarDetalle($venta));
    }

    public function actualizarCodigoOperacion(Request $request, PagoVenta $pago): VentaResource
    {
        $this->autorizarSucursal($request, $pago->venta);
        $datos = $request->validate(['codigo_operacion' => ['required', 'string', 'max:50']]);

        $this->ventas->actualizarCodigoOperacion($pago, $request->user(), $datos['codigo_operacion']);

        return new VentaResource($this->cargarDetalle($pago->venta));
    }

    private function cargarDetalle(Venta $venta): Venta
    {
        return $venta->load([
            'sucursal:id,nombre,direccion,telefono',
            'vendedor:id,name,apellido',
            'cajero:id,name,apellido',
            'anuladaPor:id,name,apellido',
            'detalles',
            'pagos',
        ]);
    }

    private function autorizarSucursal(Request $request, Venta $venta): void
    {
        abort_unless($request->user()->puedeOperarEnSucursal($venta->sucursal_id), 403, 'Esta venta es de otra sucursal.');
    }
}
