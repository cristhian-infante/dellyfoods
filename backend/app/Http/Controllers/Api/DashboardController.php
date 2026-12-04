<?php

namespace App\Http\Controllers\Api;

use App\Enums\EstadoProduccion;
use App\Enums\EstadoVenta;
use App\Enums\MetodoPago;
use App\Enums\TipoProducto;
use App\Http\Controllers\Controller;
use App\Models\Gasto;
use App\Models\Produccion;
use App\Models\Producto;
use App\Models\SesionCaja;
use App\Models\Sucursal;
use App\Models\User;
use App\Models\Venta;
use App\Services\CajaService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Resumen del día, adaptado al rol (cada bloque aparece solo si el usuario tiene el permiso):
 * - ventas (gerente/supervisor): hoy vs ayer, por método, últimos 7 días, más vendidos, gastos;
 *   la ganancia estimada solo para quien ve todas las sucursales (gerente general);
 * - por_cobrar y cajas (cajero, supervisor, gerente);
 * - mis_pedidos (vendedor);
 * - produccion (producción, supervisor, gerente);
 * - stock_bajo (todos los que ven inventario; producción solo insumos, ventas solo lo vendible).
 */
class DashboardController extends Controller
{
    private const DIAS_GRAFICO = 7;

    private const LIMITE_LISTAS = 8;

    public function __construct(private readonly CajaService $caja) {}

    public function index(Request $request): JsonResponse
    {
        $request->validate(['sucursal_id' => ['nullable', 'integer', 'exists:sucursales,id']]);

        /** @var User $user */
        $user = $request->user();
        $sucursalId = $user->resolverSucursalId($request->integer('sucursal_id') ?: null);
        $hoy = today();

        $datos = ['fecha' => $hoy->toDateString(), 'sucursal_id' => $sucursalId];

        if ($user->hasAnyPermission(['reportes.ver_sucursal', 'reportes.ver_todas_sucursales'])) {
            $datos['ventas'] = $this->ventas($sucursalId, $hoy, $user->accedeATodasLasSucursales());
        }
        if ($user->can('ventas.cobrar')) {
            $datos['por_cobrar'] = $this->porCobrar($sucursalId);
        }
        if ($user->hasAnyPermission(['caja.abrir', 'caja.ver_sucursal', 'caja.ver_todas_sucursales'])) {
            $datos['cajas'] = $this->cajas($sucursalId);
        }
        if ($user->can('ventas.crear_pedido') && ! $user->can('ventas.cobrar')) {
            $datos['mis_pedidos'] = $this->misPedidos($user, $sucursalId, $hoy);
        }
        if ($user->can('produccion.gestionar')) {
            $datos['produccion'] = $this->produccion($sucursalId, $hoy);
        }
        if ($user->can('inventario.ver')) {
            $datos['stock_bajo'] = $this->stockBajo($sucursalId, $this->tiposParaStock($user));
        }

        return response()->json(['data' => $datos]);
    }

    /** @return array<string, mixed> */
    private function ventas(?int $sucursalId, Carbon $hoy, bool $conGanancia): array
    {
        $desde = $hoy->copy()->subDays(self::DIAS_GRAFICO - 1);

        $porDia = $this->pagadas($sucursalId)
            ->where('emitida_en', '>=', $desde->copy()->startOfDay())
            ->selectRaw('DATE(emitida_en) as dia, SUM(total) as total, COUNT(*) as tickets')
            ->groupBy('dia')
            ->get()
            ->keyBy(fn ($fila) => Carbon::parse($fila->dia)->toDateString());

        $dia = fn (Carbon $fecha) => [
            'total' => round((float) ($porDia[$fecha->toDateString()]->total ?? 0), 2),
            'tickets' => (int) ($porDia[$fecha->toDateString()]->tickets ?? 0),
        ];

        $deHoy = $dia($hoy);
        $deHoy['ticket_promedio'] = $deHoy['tickets'] ? round($deHoy['total'] / $deHoy['tickets'], 2) : 0;

        $ultimos = [];
        for ($fecha = $desde->copy(); $fecha->lte($hoy); $fecha->addDay()) {
            $ultimos[] = ['fecha' => $fecha->toDateString(), ...$dia($fecha)];
        }

        $ventasHoy = fn () => $this->pagadas($sucursalId)->whereDate('emitida_en', $hoy);

        $porMetodo = DB::table('pagos_venta')
            ->whereIn('venta_id', $ventasHoy()->select('id'))
            ->selectRaw('metodo_pago, SUM(monto) as total')
            ->groupBy('metodo_pago')
            ->pluck('total', 'metodo_pago');

        $masVendidos = DB::table('detalle_ventas')
            ->whereIn('venta_id', $ventasHoy()->select('id'))
            ->selectRaw('producto_id, MAX(descripcion) as descripcion, MAX(unidad) as unidad, SUM(cantidad) as cantidad, SUM(subtotal) as total')
            ->groupBy('producto_id')
            ->orderByDesc('total')
            ->limit(5)
            ->get()
            ->map(fn ($p) => [
                'producto_id' => $p->producto_id,
                'descripcion' => $p->descripcion,
                'unidad' => $p->unidad,
                'cantidad' => round((float) $p->cantidad, 3),
                'total' => round((float) $p->total, 2),
            ]);

        $gastosHoy = Gasto::vigentes()
            ->when($sucursalId, fn ($q, $id) => $q->where('sucursal_id', $id))
            ->whereDate('fecha_gasto', $hoy)
            ->sum('monto');

        $ventas = [
            'hoy' => $deHoy,
            'ayer' => $dia($hoy->copy()->subDay()),
            'ultimos_dias' => $ultimos,
            'por_metodo' => collect(MetodoPago::cases())
                ->map(fn (MetodoPago $m) => ['metodo_pago' => $m->value, 'total' => round((float) ($porMetodo[$m->value] ?? 0), 2)])
                ->values(),
            'mas_vendidos' => $masVendidos,
            'gastos_hoy' => round((float) $gastosHoy, 2),
        ];

        if ($conGanancia) {
            // Estimada con el costo actual de cada producto (el costo histórico no se guarda por venta).
            $costo = (float) DB::table('detalle_ventas')
                ->join('productos', 'productos.id', '=', 'detalle_ventas.producto_id')
                ->whereIn('detalle_ventas.venta_id', $ventasHoy()->select('id'))
                ->sum(DB::raw('detalle_ventas.cantidad * productos.precio_costo'));
            $ganancia = $deHoy['total'] - $costo;

            $ventas['ganancia'] = [
                'costo' => round($costo, 2),
                'ganancia' => round($ganancia, 2),
                'margen' => $deHoy['total'] > 0 ? round($ganancia / $deHoy['total'] * 100, 1) : null,
            ];
        }

        return $ventas;
    }

    /** @return array{cantidad: int, total: float} */
    private function porCobrar(?int $sucursalId): array
    {
        $fila = Venta::query()
            ->where('estado', EstadoVenta::PendienteCobro)
            ->when($sucursalId, fn ($q, $id) => $q->where('sucursal_id', $id))
            ->selectRaw('COUNT(*) as cantidad, COALESCE(SUM(total), 0) as total')
            ->first();

        return ['cantidad' => (int) $fila->cantidad, 'total' => round((float) $fila->total, 2)];
    }

    /** Estado de la caja de cada sucursal del alcance (abierta o no, y su efectivo). */
    private function cajas(?int $sucursalId): array
    {
        $sucursales = Sucursal::query()
            ->where('activo', true)
            ->when($sucursalId, fn ($q, $id) => $q->whereKey($id))
            ->orderBy('id')
            ->get(['id', 'nombre']);

        $abiertas = SesionCaja::abierta()
            ->whereIn('sucursal_id', $sucursales->pluck('id'))
            ->with('usuario:id,name,apellido')
            ->get()
            ->keyBy('sucursal_id');

        return $sucursales->map(function (Sucursal $sucursal) use ($abiertas) {
            $sesion = $abiertas->get($sucursal->id);
            $resumen = $sesion ? $this->caja->resumen($sesion) : null;

            return [
                'sucursal_id' => $sucursal->id,
                'sucursal' => $sucursal->nombre,
                'abierta' => $sesion !== null,
                'sesion' => $sesion ? [
                    'id' => $sesion->id,
                    'turno' => $sesion->turno->value,
                    'abierta_en' => $sesion->abierta_en?->toIso8601String(),
                    'cajero' => trim($sesion->usuario?->name.' '.$sesion->usuario?->apellido),
                    'efectivo' => $resumen[MetodoPago::Efectivo->value]['saldo'],
                    'ingresos' => round(collect($resumen)->sum('ingresos'), 2),
                ] : null,
            ];
        })->values()->all();
    }

    /** @return array<string, array{cantidad: int, total: float}> */
    private function misPedidos(User $user, ?int $sucursalId, Carbon $hoy): array
    {
        $filas = Venta::query()
            ->where('vendedor_id', $user->id)
            ->when($sucursalId, fn ($q, $id) => $q->where('sucursal_id', $id))
            ->whereDate('created_at', $hoy)
            ->selectRaw('estado, COUNT(*) as cantidad, SUM(total) as total')
            ->groupBy('estado')
            ->get()
            ->keyBy(fn ($f) => $f->estado instanceof EstadoVenta ? $f->estado->value : $f->estado);

        return collect(EstadoVenta::cases())->mapWithKeys(fn (EstadoVenta $e) => [$e->value => [
            'cantidad' => (int) ($filas[$e->value]->cantidad ?? 0),
            'total' => round((float) ($filas[$e->value]->total ?? 0), 2),
        ]])->all();
    }

    /** @return array<string, mixed> */
    private function produccion(?int $sucursalId, Carbon $hoy): array
    {
        $delAlcance = fn () => Produccion::query()->when($sucursalId, fn ($q, $id) => $q->where('sucursal_id', $id));

        $conteo = $delAlcance()
            ->whereDate('fecha_produccion', $hoy)
            ->selectRaw('estado, COUNT(*) as cantidad')
            ->groupBy('estado')
            ->get()
            ->mapWithKeys(fn ($f) => [($f->estado instanceof EstadoProduccion ? $f->estado->value : $f->estado) => (int) $f->cantidad]);

        // Borradores de hoy o atrasados: lo que falta completar.
        $pendientes = $delAlcance()
            ->where('estado', EstadoProduccion::Borrador)
            ->whereDate('fecha_produccion', '<=', $hoy)
            ->with(['sucursal:id,nombre', 'detalles.producto:id,nombre'])
            ->orderBy('fecha_produccion')
            ->orderBy('id')
            ->limit(self::LIMITE_LISTAS)
            ->get()
            ->map(fn (Produccion $p) => [
                'id' => $p->id,
                'fecha_produccion' => $p->fecha_produccion->toDateString(),
                'turno' => $p->turno->value,
                'sucursal' => $p->sucursal?->nombre,
                'productos' => $p->detalles->map(fn ($d) => $d->producto?->nombre)->filter()->values(),
            ]);

        return [
            'hoy' => collect(EstadoProduccion::cases())->mapWithKeys(fn (EstadoProduccion $e) => [$e->value => $conteo[$e->value] ?? 0]),
            'pendientes' => $pendientes,
        ];
    }

    /**
     * @param  list<string>|null  $tipos  null = todos
     * @return array{total: int, productos: mixed}
     */
    private function stockBajo(?int $sucursalId, ?array $tipos): array
    {
        // El mínimo se compara con el stock de cada sucursal: con "todas", una alerta por sucursal
        // (con su stock), no la suma de todas, que puede estar muy por encima del mínimo.
        $sucursales = Sucursal::query()
            ->where('activo', true)
            ->when($sucursalId, fn ($q, $id) => $q->whereKey($id))
            ->orderBy('id')
            ->get(['id', 'nombre']);

        $total = 0;
        $alertas = collect();
        foreach ($sucursales as $sucursal) {
            $consulta = fn () => Producto::query()
                ->where('activo', true)
                ->when($tipos, fn (Builder $q, $t) => $q->whereIn('tipo', $t))
                ->bajoStock($sucursal->id);

            $total += $consulta()->count();
            $alertas = $alertas->concat($consulta()
                ->conStock($sucursal->id)
                ->orderBy('nombre')
                ->limit(self::LIMITE_LISTAS)
                ->get()
                ->map(fn (Producto $p) => [
                    'id' => $p->id,
                    'nombre' => $p->nombre,
                    'unidad' => $p->unidad,
                    'sucursal_id' => $sucursal->id,
                    'sucursal' => $sucursal->nombre,
                    'stock' => round((float) $p->stock, 3),
                    'stock_minimo' => round((float) $p->stock_minimo, 3),
                    'contenido_cantidad' => $p->contenido_cantidad,
                    'contenido_unidad' => $p->contenido_unidad,
                ]));
        }

        // Primero lo agotado, luego lo más lejos del mínimo (en proporción).
        $productos = $alertas
            ->sortBy(fn ($p) => [$p['stock'] > 0, $p['stock_minimo'] > 0 ? $p['stock'] / $p['stock_minimo'] : 1, $p['nombre']])
            ->take(self::LIMITE_LISTAS)
            ->values();

        return ['total' => $total, 'productos' => $productos];
    }

    /** Producción ve insumos; quien solo vende ve lo vendible; supervisor y gerente, todo. */
    private function tiposParaStock(User $user): ?array
    {
        if ($user->can('productos.gestionar')) {
            return null;
        }
        if ($user->can('produccion.gestionar')) {
            return [TipoProducto::Insumo->value, TipoProducto::Ambos->value];
        }

        return [TipoProducto::ProductoTerminado->value, TipoProducto::Ambos->value];
    }

    private function pagadas(?int $sucursalId): Builder
    {
        return Venta::query()
            ->where('estado', EstadoVenta::Pagada)
            ->when($sucursalId, fn ($q, $id) => $q->where('sucursal_id', $id));
    }
}
