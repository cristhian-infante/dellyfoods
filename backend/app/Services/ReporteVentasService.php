<?php

namespace App\Services;

use App\Enums\EstadoVenta;
use App\Enums\MetodoPago;
use App\Enums\TipoComprobanteVenta;
use App\Models\Venta;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Reporte de ventas de un periodo: solo ventas cobradas (pagadas), por fecha de cobro.
 * Lo usan la pantalla (JSON) y la descarga en Excel, así ambos muestran lo mismo.
 */
class ReporteVentasService
{
    /** Hasta este número de días se agrupa por día; con más, por mes. */
    public const MAX_DIAS_POR_DIA = 62;

    /** @return array<string, mixed> */
    public function generar(Carbon $desde, Carbon $hasta, ?int $sucursalId): array
    {
        $desde = $desde->copy()->startOfDay();
        $hasta = $hasta->copy()->endOfDay();
        $pagadas = fn () => $this->delPeriodo($desde, $hasta, $sucursalId)->where('ventas.estado', EstadoVenta::Pagada);

        $totales = $pagadas()->selectRaw('COUNT(*) as tickets, COALESCE(SUM(total), 0) as total, COALESCE(SUM(descuento), 0) as descuento')->first();
        $total = round((float) $totales->total, 2);
        $tickets = (int) $totales->tickets;

        $anuladas = $this->delPeriodo($desde, $hasta, $sucursalId)
            ->where('ventas.estado', EstadoVenta::Anulada)
            ->selectRaw('COUNT(*) as cantidad, COALESCE(SUM(total), 0) as total')
            ->first();

        $porMes = (int) $desde->diffInDays($hasta) + 1 > self::MAX_DIAS_POR_DIA;

        return [
            'desde' => $desde->toDateString(),
            'hasta' => $hasta->toDateString(),
            'sucursal_id' => $sucursalId,
            'agrupacion' => $porMes ? 'mes' : 'dia',
            'resumen' => [
                'total' => $total,
                'tickets' => $tickets,
                'ticket_promedio' => $tickets ? round($total / $tickets, 2) : 0,
                'descuentos' => round((float) $totales->descuento, 2),
                'anuladas' => ['cantidad' => (int) $anuladas->cantidad, 'total' => round((float) $anuladas->total, 2)],
            ],
            'por_periodo' => $this->porPeriodo($pagadas(), $desde, $hasta, $porMes),
            'por_producto' => $this->porProducto($pagadas(), $total),
            'por_vendedor' => $this->porUsuario($pagadas(), 'vendedor_id'),
            'por_cajero' => $this->porUsuario($pagadas(), 'cajero_id'),
            'por_metodo' => $this->porMetodo($pagadas()),
            'por_comprobante' => $this->porComprobante($pagadas()),
            'por_sucursal' => $sucursalId ? [] : $this->porSucursal($pagadas()),
        ];
    }

    private function delPeriodo(Carbon $desde, Carbon $hasta, ?int $sucursalId): Builder
    {
        // Las anuladas cuentan por su fecha de cobro (emitida_en); un pedido cancelado sin cobrar no tiene.
        return Venta::query()
            ->whereBetween('ventas.emitida_en', [$desde, $hasta])
            ->when($sucursalId, fn ($q, $id) => $q->where('ventas.sucursal_id', $id));
    }

    /** Todos los días (o meses) del rango, aunque no tengan ventas. */
    private function porPeriodo(Builder $pagadas, Carbon $desde, Carbon $hasta, bool $porMes): array
    {
        $filas = $pagadas
            ->selectRaw('DATE(emitida_en) as dia, SUM(total) as total, COUNT(*) as tickets')
            ->groupBy('dia')
            ->get();

        $clave = fn (Carbon $f) => $porMes ? $f->format('Y-m') : $f->toDateString();
        $acumulado = [];
        foreach ($filas as $fila) {
            $k = $clave(Carbon::parse($fila->dia));
            $acumulado[$k]['total'] = ($acumulado[$k]['total'] ?? 0) + (float) $fila->total;
            $acumulado[$k]['tickets'] = ($acumulado[$k]['tickets'] ?? 0) + (int) $fila->tickets;
        }

        $periodos = [];
        $cursor = $porMes ? $desde->copy()->startOfMonth() : $desde->copy();
        while ($cursor->lte($hasta)) {
            $k = $clave($cursor);
            $periodos[] = [
                'periodo' => $k,
                'total' => round($acumulado[$k]['total'] ?? 0, 2),
                'tickets' => $acumulado[$k]['tickets'] ?? 0,
            ];
            $porMes ? $cursor->addMonthNoOverflow() : $cursor->addDay();
        }

        return $periodos;
    }

    private function porProducto(Builder $pagadas, float $total): array
    {
        return DB::table('detalle_ventas')
            ->join('productos', 'productos.id', '=', 'detalle_ventas.producto_id')
            ->leftJoin('categorias', 'categorias.id', '=', 'productos.categoria_id')
            ->whereIn('detalle_ventas.venta_id', $pagadas->select('ventas.id'))
            ->selectRaw('detalle_ventas.producto_id, productos.nombre, productos.sku, MAX(categorias.nombre) as categoria,
                MAX(detalle_ventas.unidad) as unidad, SUM(detalle_ventas.cantidad) as cantidad, SUM(detalle_ventas.subtotal) as total')
            ->groupBy('detalle_ventas.producto_id', 'productos.nombre', 'productos.sku')
            ->orderByDesc('total')
            ->get()
            ->map(fn ($p) => [
                'producto_id' => $p->producto_id,
                'nombre' => $p->nombre,
                'sku' => $p->sku,
                'categoria' => $p->categoria,
                'unidad' => $p->unidad,
                'cantidad' => round((float) $p->cantidad, 3),
                'total' => round((float) $p->total, 2),
                'participacion' => $total > 0 ? round((float) $p->total / $total * 100, 1) : 0,
            ])
            ->all();
    }

    private function porUsuario(Builder $pagadas, string $columna): array
    {
        return $pagadas
            ->join('users', 'users.id', '=', "ventas.{$columna}")
            ->selectRaw("ventas.{$columna} as user_id, users.name, users.apellido, COUNT(*) as tickets, SUM(ventas.total) as total")
            ->groupBy("ventas.{$columna}", 'users.name', 'users.apellido')
            ->orderByDesc('total')
            ->get()
            ->map(fn ($u) => [
                'user_id' => $u->user_id,
                'nombre' => trim($u->name.' '.$u->apellido),
                'tickets' => (int) $u->tickets,
                'total' => round((float) $u->total, 2),
            ])
            ->all();
    }

    private function porMetodo(Builder $pagadas): array
    {
        $filas = DB::table('pagos_venta')
            ->whereIn('venta_id', $pagadas->select('ventas.id'))
            ->selectRaw('metodo_pago, COUNT(*) as pagos, SUM(monto) as total')
            ->groupBy('metodo_pago')
            ->get()
            ->keyBy('metodo_pago');

        return collect(MetodoPago::cases())->map(fn (MetodoPago $m) => [
            'metodo_pago' => $m->value,
            'pagos' => (int) ($filas[$m->value]->pagos ?? 0),
            'total' => round((float) ($filas[$m->value]->total ?? 0), 2),
        ])->all();
    }

    private function porComprobante(Builder $pagadas): array
    {
        $filas = $pagadas
            ->selectRaw('tipo_comprobante, COUNT(*) as cantidad, SUM(total) as total')
            ->groupBy('tipo_comprobante')
            ->get()
            ->keyBy(fn ($f) => $f->tipo_comprobante instanceof TipoComprobanteVenta ? $f->tipo_comprobante->value : $f->tipo_comprobante);

        return collect(TipoComprobanteVenta::cases())->map(fn (TipoComprobanteVenta $t) => [
            'tipo_comprobante' => $t->value,
            'cantidad' => (int) ($filas[$t->value]->cantidad ?? 0),
            'total' => round((float) ($filas[$t->value]->total ?? 0), 2),
        ])->all();
    }

    private function porSucursal(Builder $pagadas): array
    {
        return $pagadas
            ->join('sucursales', 'sucursales.id', '=', 'ventas.sucursal_id')
            ->selectRaw('ventas.sucursal_id, sucursales.nombre, COUNT(*) as tickets, SUM(ventas.total) as total')
            ->groupBy('ventas.sucursal_id', 'sucursales.nombre')
            ->orderByDesc('total')
            ->get()
            ->map(fn ($s) => [
                'sucursal_id' => $s->sucursal_id,
                'nombre' => $s->nombre,
                'tickets' => (int) $s->tickets,
                'total' => round((float) $s->total, 2),
            ])
            ->all();
    }
}
