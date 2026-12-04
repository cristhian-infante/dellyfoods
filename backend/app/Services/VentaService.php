<?php

namespace App\Services;

use App\Enums\AfectacionIgv;
use App\Enums\CategoriaMovimientoCaja;
use App\Enums\EstadoVenta;
use App\Enums\MetodoPago;
use App\Enums\MotivoMovimientoInventario;
use App\Enums\TipoComprobanteVenta;
use App\Enums\TipoDocumentoIdentidad;
use App\Enums\TipoMovimientoCaja;
use App\Enums\TipoMovimientoInventario;
use App\Enums\TipoProducto;
use App\Models\Cliente;
use App\Models\PagoVenta;
use App\Models\Producto;
use App\Models\SerieComprobante;
use App\Models\SesionCaja;
use App\Models\StockSucursal;
use App\Models\User;
use App\Models\Venta;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Flujo de venta: el vendedor arma el pedido (pendiente_cobro), el cajero lo cobra
 * (asigna comprobante, descuenta stock y registra el dinero en la caja abierta).
 * Los precios de venta incluyen IGV.
 */
class VentaService
{
    public const TASA_IGV = 0.18;

    /** Por encima de este monto una boleta debe identificar al cliente (regla SUNAT). */
    public const BOLETA_MONTO_IDENTIFICACION = 700;

    public function __construct(
        private readonly InventarioService $inventario,
        private readonly CajaService $caja,
    ) {}

    /**
     * @param  list<array{producto_id: int, cantidad: float}>  $items
     */
    public function crearPedido(User $vendedor, int $sucursalId, array $items, ?string $observaciones = null): Venta
    {
        $cantidades = $this->agruparItems($items);
        $productos = Producto::whereKey($cantidades->keys())->get()->keyBy('id');
        $this->validarProductosVendibles($productos, $cantidades);

        return DB::transaction(function () use ($vendedor, $sucursalId, $cantidades, $productos, $observaciones) {
            $this->validarStock($sucursalId, $productos, $cantidades);
            $lineas = $cantidades->map(fn (float $cantidad, int $id) => $this->calcularLinea($productos[$id], $cantidad));

            $venta = Venta::create([
                'sucursal_id' => $sucursalId,
                'vendedor_id' => $vendedor->id,
                'tipo_comprobante' => TipoComprobanteVenta::Ticket, // se define al cobrar
                'estado' => EstadoVenta::PendienteCobro,
                'observaciones' => $observaciones,
                ...$this->totales($lineas),
            ]);

            $venta->detalles()->createMany($lineas->values()->all());

            return $venta;
        });
    }

    /**
     * @param  array{
     *   tipo_comprobante: string,
     *   cliente_id?: int|null,
     *   cliente_doc_tipo?: string|null,
     *   cliente_doc_numero?: string|null,
     *   cliente_nombre?: string|null,
     *   cliente_direccion?: string|null,
     *   pagos: list<array{metodo_pago: string, monto: float, monto_recibido?: float|null, codigo_operacion?: string|null}>
     * }  $datos
     */
    public function cobrar(Venta $venta, User $cajero, array $datos): Venta
    {
        return DB::transaction(function () use ($venta, $cajero, $datos) {
            $venta = Venta::whereKey($venta->id)->lockForUpdate()->firstOrFail();

            if ($venta->estado !== EstadoVenta::PendienteCobro) {
                throw ValidationException::withMessages(['venta' => 'Este pedido ya fue cobrado o anulado.']);
            }

            // Bloquear la sesión evita que la caja se cierre a mitad del cobro.
            $sesion = SesionCaja::whereKey($this->caja->sesionAbiertaOFallar($venta->sucursal_id)->id)
                ->lockForUpdate()
                ->firstOrFail();

            $tipo = TipoComprobanteVenta::from($datos['tipo_comprobante']);
            $total = (float) $venta->total;
            $cliente = $this->resolverCliente($tipo, $total, $datos);
            $pagos = $this->validarPagos($total, $datos['pagos']);
            $serie = $this->siguienteNumero($venta->sucursal_id, $tipo);

            // Descontar stock: si falta, se revierte todo y el cobro no procede.
            foreach ($venta->detalles as $detalle) {
                try {
                    $this->inventario->registrarMovimiento(
                        $venta->sucursal_id, $detalle->producto_id, $cajero,
                        TipoMovimientoInventario::Salida, MotivoMovimientoInventario::Venta,
                        (float) $detalle->cantidad, referencia: $venta,
                    );
                } catch (ValidationException $e) {
                    throw ValidationException::withMessages([
                        'items' => "{$detalle->descripcion}: ".($e->errors()['cantidad'][0] ?? 'stock insuficiente.'),
                    ]);
                }
            }

            $venta->fill([
                'sesion_caja_id' => $sesion->id,
                'cajero_id' => $cajero->id,
                'tipo_comprobante' => $tipo,
                'serie_comprobante_id' => $serie->id,
                'serie' => $serie->serie,
                'numero' => $serie->ultimo_numero,
                'estado' => EstadoVenta::Pagada,
                'emitida_en' => now(),
                ...$cliente,
            ])->save();

            foreach ($pagos as $pago) {
                $venta->pagos()->create([...$pago, 'sesion_caja_id' => $sesion->id]);
                $this->caja->registrarMovimiento(
                    $sesion, $cajero, TipoMovimientoCaja::Ingreso, CategoriaMovimientoCaja::Venta,
                    MetodoPago::from($pago['metodo_pago']), $pago['monto'],
                    codigoOperacion: $pago['codigo_operacion'], referencia: $venta,
                    descripcion: 'Venta '.$venta->numeroComprobante(),
                );
            }

            return $venta;
        });
    }

    /**
     * Pedido pendiente: solo se marca anulado. Venta cobrada: devuelve el stock
     * y registra la devolución del dinero en la caja abierta de la sucursal.
     */
    public function anular(Venta $venta, User $usuario, string $motivo): Venta
    {
        return DB::transaction(function () use ($venta, $usuario, $motivo) {
            $venta = Venta::whereKey($venta->id)->lockForUpdate()->firstOrFail();

            if ($venta->estado === EstadoVenta::Anulada) {
                throw ValidationException::withMessages(['venta' => 'Esta venta ya está anulada.']);
            }

            if ($venta->estado === EstadoVenta::Pagada) {
                $sesion = SesionCaja::whereKey($this->caja->sesionAbiertaOFallar($venta->sucursal_id)->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                foreach ($venta->detalles as $detalle) {
                    $this->inventario->registrarMovimiento(
                        $venta->sucursal_id, $detalle->producto_id, $usuario,
                        TipoMovimientoInventario::Entrada, MotivoMovimientoInventario::AnulacionVenta,
                        (float) $detalle->cantidad, referencia: $venta, observaciones: $motivo,
                    );
                }

                foreach ($venta->pagos as $pago) {
                    $this->caja->registrarMovimiento(
                        $sesion, $usuario, TipoMovimientoCaja::Egreso, CategoriaMovimientoCaja::Venta,
                        $pago->metodo_pago, (float) $pago->monto, referencia: $venta,
                        descripcion: 'Anulación '.$venta->numeroComprobante(),
                    );
                }
            }

            $venta->fill([
                'estado' => EstadoVenta::Anulada,
                'anulada_en' => now(),
                'anulada_por' => $usuario->id,
                'motivo_anulacion' => $motivo,
            ])->save();

            return $venta;
        });
    }

    /** Registra o corrige el código de operación de un pago no efectivo (Yape, tarjeta…). */
    public function actualizarCodigoOperacion(PagoVenta $pago, User $usuario, string $codigo): PagoVenta
    {
        if ($pago->metodo_pago === MetodoPago::Efectivo) {
            throw ValidationException::withMessages(['codigo_operacion' => 'Los pagos en efectivo no llevan código de operación.']);
        }

        $pago->update([
            'codigo_operacion' => $codigo,
            'codigo_operacion_actualizado_en' => now(),
            'codigo_operacion_actualizado_por' => $usuario->id,
        ]);

        return $pago;
    }

    // ---------------------------------------------------------------------

    /** @return Collection<int, float> producto_id => cantidad total (se suman líneas repetidas) */
    private function agruparItems(array $items): Collection
    {
        return collect($items)
            ->groupBy('producto_id')
            ->map(fn (Collection $grupo) => round((float) $grupo->sum('cantidad'), 3));
    }

    private function validarProductosVendibles(Collection $productos, Collection $cantidades): void
    {
        foreach ($cantidades->keys() as $id) {
            $producto = $productos[$id] ?? null;

            if (! $producto || ! $producto->activo) {
                throw ValidationException::withMessages(['items' => 'Uno de los productos no existe o está inactivo.']);
            }
            if ($producto->tipo === TipoProducto::Insumo) {
                throw ValidationException::withMessages(['items' => "{$producto->nombre} es un insumo y no se vende."]);
            }
        }
    }

    /**
     * Verificación al armar el pedido. El stock se descuenta al cobrar, así que lo que ya está
     * en otros pedidos por cobrar no está disponible. Bloquea las filas de stock para que dos
     * pedidos simultáneos no tomen la misma mercadería.
     */
    private function validarStock(int $sucursalId, Collection $productos, Collection $cantidades): void
    {
        $stocks = StockSucursal::where('sucursal_id', $sucursalId)
            ->whereIn('producto_id', $cantidades->keys())
            ->orderBy('producto_id')
            ->lockForUpdate()
            ->pluck('cantidad', 'producto_id');
        $reservado = Producto::reservadoEnPedidos($sucursalId, $cantidades->keys());

        foreach ($cantidades as $id => $cantidad) {
            $stock = (float) ($stocks[$id] ?? 0);
            $enPedidos = (float) ($reservado[$id] ?? 0);
            $disponible = $stock - $enPedidos;
            if ($cantidad > $disponible + 0.0005) {
                throw ValidationException::withMessages([
                    'items' => $enPedidos > 0
                        ? sprintf(
                            'Stock insuficiente de %s: hay %s, pero %s ya están en pedidos por cobrar (disponible %s).',
                            $productos[$id]->nombre, $this->formatear($stock), $this->formatear($enPedidos),
                            $this->formatear(max($disponible, 0)),
                        )
                        : sprintf('Stock insuficiente de %s: hay %s.', $productos[$id]->nombre, $this->formatear($stock)),
                ]);
            }
        }
    }

    /** Precio con IGV incluido → desglose de la línea. */
    private function calcularLinea(Producto $producto, float $cantidad): array
    {
        $precio = (float) $producto->precio_venta;
        $subtotal = round($cantidad * $precio, 2);
        $igv = $producto->afectacion_igv === AfectacionIgv::Gravado
            ? round($subtotal - $subtotal / (1 + self::TASA_IGV), 2)
            : 0.0;

        return [
            'producto_id' => $producto->id,
            'descripcion' => $producto->nombre,
            'unidad' => $producto->unidad,
            'cantidad' => $cantidad,
            'precio_unitario' => $precio,
            'afectacion_igv' => $producto->afectacion_igv,
            'igv' => $igv,
            'subtotal' => $subtotal,
        ];
    }

    private function totales(Collection $lineas): array
    {
        $suma = fn (AfectacionIgv $af, string $campo) => $lineas
            ->filter(fn ($l) => $l['afectacion_igv'] === $af)
            ->sum($campo);

        $igv = round($lineas->sum('igv'), 2);

        return [
            'op_gravada' => round($suma(AfectacionIgv::Gravado, 'subtotal') - $igv, 2),
            'op_exonerada' => round($suma(AfectacionIgv::Exonerado, 'subtotal'), 2),
            'op_inafecta' => round($suma(AfectacionIgv::Inafecto, 'subtotal'), 2),
            'igv' => $igv,
            'descuento' => 0,
            'total' => round($lineas->sum('subtotal'), 2),
        ];
    }

    /** Datos del cliente que se copian a la venta; registra o actualiza el cliente si trae documento. */
    private function resolverCliente(TipoComprobanteVenta $tipo, float $total, array $datos): array
    {
        if (! empty($datos['cliente_id'])) {
            $cliente = Cliente::findOrFail($datos['cliente_id']);
        } elseif (! empty($datos['cliente_doc_numero'])) {
            $cliente = Cliente::updateOrCreate(
                ['tipo_documento' => $datos['cliente_doc_tipo'], 'numero_documento' => $datos['cliente_doc_numero']],
                array_filter([
                    'nombre' => $datos['cliente_nombre'] ?? null,
                    'direccion' => $datos['cliente_direccion'] ?? null,
                ]),
            );
        } else {
            $cliente = null;
        }

        if ($tipo === TipoComprobanteVenta::Factura) {
            if (! $cliente || $cliente->tipo_documento !== TipoDocumentoIdentidad::Ruc) {
                throw ValidationException::withMessages(['cliente_doc_numero' => 'La factura requiere un cliente con RUC.']);
            }
            if (blank($cliente->direccion)) {
                throw ValidationException::withMessages(['cliente_direccion' => 'La factura requiere la dirección del cliente.']);
            }
        }

        if ($tipo === TipoComprobanteVenta::Boleta && $total > self::BOLETA_MONTO_IDENTIFICACION && ! $cliente) {
            throw ValidationException::withMessages([
                'cliente_doc_numero' => 'Una boleta de más de S/ '.self::BOLETA_MONTO_IDENTIFICACION.' requiere el documento del cliente.',
            ]);
        }

        return $cliente
            ? [
                'cliente_id' => $cliente->id,
                'cliente_doc_tipo' => $cliente->tipo_documento,
                'cliente_doc_numero' => $cliente->numero_documento,
                'cliente_nombre' => $cliente->nombre,
                'cliente_direccion' => $cliente->direccion,
            ]
            : [
                'cliente_id' => null,
                'cliente_doc_tipo' => null,
                'cliente_doc_numero' => null,
                'cliente_nombre' => 'CLIENTES VARIOS',
                'cliente_direccion' => null,
            ];
    }

    /** Los pagos deben sumar el total; solo el efectivo admite vuelto. */
    private function validarPagos(float $total, array $pagos): array
    {
        $normalizados = [];
        foreach ($pagos as $i => $pago) {
            $metodo = MetodoPago::from($pago['metodo_pago']);
            $monto = round((float) $pago['monto'], 2);
            $recibido = isset($pago['monto_recibido']) ? round((float) $pago['monto_recibido'], 2) : null;

            if ($metodo === MetodoPago::Efectivo) {
                $recibido ??= $monto;
                if ($recibido < $monto) {
                    throw ValidationException::withMessages(["pagos.$i.monto_recibido" => 'El efectivo recibido no cubre el monto.']);
                }
            } else {
                $recibido = null;
            }

            $normalizados[] = [
                'metodo_pago' => $metodo->value,
                'monto' => $monto,
                'monto_recibido' => $recibido,
                'vuelto' => $recibido !== null ? round($recibido - $monto, 2) : 0,
                'codigo_operacion' => $metodo === MetodoPago::Efectivo ? null : ($pago['codigo_operacion'] ?? null),
            ];
        }

        $pagado = round(array_sum(array_column($normalizados, 'monto')), 2);
        if (abs($pagado - $total) > 0.009) {
            throw ValidationException::withMessages([
                'pagos' => sprintf('Los pagos suman S/ %.2f y el total es S/ %.2f.', $pagado, $total),
            ]);
        }

        return $normalizados;
    }

    /** Reserva el siguiente correlativo de la serie (bloqueada hasta terminar la transacción). */
    private function siguienteNumero(int $sucursalId, TipoComprobanteVenta $tipo): SerieComprobante
    {
        $serie = SerieComprobante::where('sucursal_id', $sucursalId)
            ->where('tipo_comprobante', $tipo)
            ->where('activo', true)
            ->orderBy('serie')
            ->lockForUpdate()
            ->first();

        if (! $serie) {
            throw ValidationException::withMessages([
                'tipo_comprobante' => 'Esta sucursal no tiene una serie activa para '.$tipo->value.'.',
            ]);
        }

        $serie->increment('ultimo_numero');

        return $serie;
    }

    private function formatear(float $valor): string
    {
        return rtrim(rtrim(number_format($valor, 3, '.', ''), '0'), '.');
    }
}
