<?php

namespace App\Services;

use App\Enums\AfectacionIgv;
use App\Enums\CategoriaMovimientoCaja;
use App\Enums\CondicionPago;
use App\Enums\EstadoCompra;
use App\Enums\MetodoPago;
use App\Enums\MotivoMovimientoInventario;
use App\Enums\TipoComprobanteCompra;
use App\Enums\TipoMovimientoCaja;
use App\Enums\TipoMovimientoInventario;
use App\Models\Compra;
use App\Models\Producto;
use App\Models\SesionCaja;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Compras a proveedores.
 * - Registrar: suma stock (kardex "compra"), el costo del producto pasa a ser el de esta compra
 *   (último costo) y, si se pagó en efectivo con dinero de la caja, registra el egreso.
 * - Los costos se ingresan con IGV incluido; en una factura se separa el IGV de las líneas gravadas.
 * - Crédito: queda "por pagar" hasta que se marca como pagada.
 * - Anular: retira el stock que entró y devuelve a la caja lo que salió de ella.
 */
class CompraService
{
    private const TASA_IGV = 0.18;

    public function __construct(
        private readonly InventarioService $inventario,
        private readonly CajaService $caja,
    ) {}

    /**
     * @param  array<string, mixed>  $datos  Validados por CompraRequest.
     */
    public function registrar(User $usuario, int $sucursalId, array $datos): Compra
    {
        return DB::transaction(function () use ($usuario, $sucursalId, $datos) {
            $tipo = TipoComprobanteCompra::from($datos['tipo_comprobante']);
            $condicion = CondicionPago::from($datos['condicion_pago']);
            $metodo = $condicion === CondicionPago::Contado ? MetodoPago::from($datos['metodo_pago']) : null;
            $desdeCaja = $metodo === MetodoPago::Efectivo && (bool) ($datos['pagado_desde_caja'] ?? false);

            $productos = Producto::whereIn('id', array_column($datos['items'], 'producto_id'))
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $lineas = [];
            $total = 0.0;
            $igv = 0.0;
            foreach ($datos['items'] as $i => $item) {
                $producto = $productos->get($item['producto_id']);
                if (! $producto || ! $producto->activo) {
                    throw ValidationException::withMessages(["items.$i.producto_id" => 'El producto no existe o está inactivo.']);
                }
                $cantidad = round((float) $item['cantidad'], 3);
                $costo = round((float) $item['costo_unitario'], 4);
                $subtotal = round($cantidad * $costo, 2);
                $total += $subtotal;
                if ($tipo === TipoComprobanteCompra::Factura && $producto->afectacion_igv === AfectacionIgv::Gravado) {
                    $igv += $subtotal - $subtotal / (1 + self::TASA_IGV);
                }
                $lineas[] = ['producto' => $producto, 'cantidad' => $cantidad, 'costo' => $costo, 'subtotal' => $subtotal];
            }
            $total = round($total, 2);
            $igv = round($igv, 2);

            $sesion = $desdeCaja ? $this->caja->sesionConEfectivo($sucursalId, $total, 'la compra') : null;
            $conComprobante = $tipo !== TipoComprobanteCompra::SinComprobante;
            $contado = $condicion === CondicionPago::Contado;

            $compra = Compra::create([
                'sucursal_id' => $sucursalId,
                'proveedor_id' => $datos['proveedor_id'] ?? null,
                'user_id' => $usuario->id,
                'sesion_caja_id' => $sesion?->id,
                'tipo_comprobante' => $tipo,
                'serie_comprobante' => $conComprobante ? ($datos['serie_comprobante'] ?? null) : null,
                'numero_comprobante' => $conComprobante ? ($datos['numero_comprobante'] ?? null) : null,
                'condicion_pago' => $condicion,
                'metodo_pago' => $metodo,
                'pagado_desde_caja' => $desdeCaja,
                'subtotal' => round($total - $igv, 2),
                'igv' => $igv,
                'total' => $total,
                'fecha_compra' => $datos['fecha_compra'],
                'fecha_vencimiento' => $contado ? null : ($datos['fecha_vencimiento'] ?? null),
                'estado' => EstadoCompra::Registrada,
                'pagada_en' => $contado ? now() : null,
                'pagada_por' => $contado ? $usuario->id : null,
                'observaciones' => $datos['observaciones'] ?? null,
            ]);

            foreach ($lineas as $linea) {
                $compra->detalles()->create([
                    'producto_id' => $linea['producto']->id,
                    'cantidad' => $linea['cantidad'],
                    'costo_unitario' => $linea['costo'],
                    'subtotal' => $linea['subtotal'],
                ]);

                $this->inventario->registrarMovimiento(
                    $sucursalId, $linea['producto']->id, $usuario,
                    TipoMovimientoInventario::Entrada, MotivoMovimientoInventario::Compra,
                    $linea['cantidad'], $linea['costo'], referencia: $compra,
                    observaciones: $compra->documento(),
                );

                // Último costo: el producto queda con el costo de esta compra.
                $linea['producto']->update(['precio_costo' => $linea['costo']]);
            }

            if ($sesion) {
                $this->caja->registrarMovimiento(
                    $sesion, $usuario, TipoMovimientoCaja::Egreso, CategoriaMovimientoCaja::Compra,
                    MetodoPago::Efectivo, $total, referencia: $compra,
                    descripcion: 'Compra '.$compra->documento().$this->sufijoProveedor($compra),
                );
            }

            return $compra;
        });
    }

    /** Paga una compra a crédito (opcionalmente con efectivo de la caja abierta). */
    public function pagar(Compra $compra, User $usuario, MetodoPago $metodo, bool $desdeCaja): Compra
    {
        return DB::transaction(function () use ($compra, $usuario, $metodo, $desdeCaja) {
            $compra = Compra::whereKey($compra->id)->lockForUpdate()->firstOrFail();

            if ($compra->estado === EstadoCompra::Anulada) {
                throw ValidationException::withMessages(['compra' => 'La compra está anulada.']);
            }
            if ($compra->estaPagada()) {
                throw ValidationException::withMessages(['compra' => 'Esta compra ya está pagada.']);
            }

            $desdeCaja = $desdeCaja && $metodo === MetodoPago::Efectivo;
            $sesion = $desdeCaja ? $this->caja->sesionConEfectivo($compra->sucursal_id, (float) $compra->total, 'la compra') : null;

            $compra->fill([
                'metodo_pago' => $metodo,
                'pagado_desde_caja' => $desdeCaja,
                'sesion_caja_id' => $sesion?->id,
                'pagada_en' => now(),
                'pagada_por' => $usuario->id,
            ])->save();

            if ($sesion) {
                $this->caja->registrarMovimiento(
                    $sesion, $usuario, TipoMovimientoCaja::Egreso, CategoriaMovimientoCaja::Compra,
                    MetodoPago::Efectivo, (float) $compra->total, referencia: $compra,
                    descripcion: 'Pago compra '.$compra->documento().$this->sufijoProveedor($compra),
                );
            }

            return $compra;
        });
    }

    /** Retira el stock que entró y, si se pagó con dinero de la caja, lo devuelve a la caja abierta. */
    public function anular(Compra $compra, User $usuario, string $motivo): Compra
    {
        return DB::transaction(function () use ($compra, $usuario, $motivo) {
            $compra = Compra::whereKey($compra->id)->lockForUpdate()->firstOrFail();

            if ($compra->estado === EstadoCompra::Anulada) {
                throw ValidationException::withMessages(['compra' => 'Esta compra ya está anulada.']);
            }

            $sesion = null;
            if ($compra->pagado_desde_caja) {
                $sesion = SesionCaja::whereKey($this->caja->sesionAbiertaOFallar($compra->sucursal_id)->id)
                    ->lockForUpdate()
                    ->firstOrFail();
            }

            foreach ($compra->detalles()->with('producto:id,nombre')->get() as $detalle) {
                try {
                    $this->inventario->registrarMovimiento(
                        $compra->sucursal_id, $detalle->producto_id, $usuario,
                        TipoMovimientoInventario::Salida, MotivoMovimientoInventario::AnulacionCompra,
                        (float) $detalle->cantidad, (float) $detalle->costo_unitario, referencia: $compra,
                        observaciones: $motivo,
                    );
                } catch (ValidationException $e) {
                    // Parte de lo comprado ya se vendió o se usó: no se puede retirar todo.
                    throw ValidationException::withMessages([
                        'compra' => "No se puede anular: {$detalle->producto->nombre}. ".collect($e->errors())->flatten()->first(),
                    ]);
                }
            }

            if ($sesion) {
                $this->caja->registrarMovimiento(
                    $sesion, $usuario, TipoMovimientoCaja::Ingreso, CategoriaMovimientoCaja::Compra,
                    MetodoPago::Efectivo, (float) $compra->total, referencia: $compra,
                    descripcion: 'Anulación compra '.$compra->documento(),
                );
            }

            $compra->fill([
                'estado' => EstadoCompra::Anulada,
                'anulada_en' => now(),
                'anulada_por' => $usuario->id,
                'motivo_anulacion' => $motivo,
            ])->save();

            return $compra;
        });
    }

    private function sufijoProveedor(Compra $compra): string
    {
        $nombre = $compra->proveedor()->value('nombre');

        return $nombre ? " · {$nombre}" : '';
    }
}
