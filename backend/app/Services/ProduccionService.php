<?php

namespace App\Services;

use App\Enums\EstadoProduccion;
use App\Enums\MotivoMovimientoInventario;
use App\Enums\TipoMovimientoInventario;
use App\Enums\Turno;
use App\Models\DetalleProduccion;
use App\Models\Produccion;
use App\Models\Producto;
use App\Models\Receta;
use App\Models\StockSucursal;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Órdenes de producción.
 * - Borrador: se planifica (qué y cuánto) y se edita sin tocar stock.
 * - Completar: se guardan las cantidades finales, se descuentan los insumos (consumo real),
 *   entra el producto terminado y su costo pasa a ser el de esta producción (último costo).
 *   Si falta algún insumo no se completa.
 * - Anular: un borrador solo se descarta; una completada revierte el stock (si el producto aún está).
 */
class ProduccionService
{
    public function __construct(private readonly InventarioService $inventario) {}

    /**
     * Crea o reemplaza un borrador.
     *
     * @param  array<string, mixed>  $datos  Validados por ProduccionRequest.
     */
    public function guardarBorrador(User $usuario, int $sucursalId, array $datos, ?Produccion $produccion = null): Produccion
    {
        return DB::transaction(function () use ($usuario, $sucursalId, $datos, $produccion) {
            if ($produccion) {
                $produccion = $this->bloquearBorrador($produccion);
                $produccion->fill($this->cabecera($datos))->save();
            } else {
                $produccion = Produccion::create($this->cabecera($datos) + [
                    'sucursal_id' => $sucursalId,
                    'user_id' => $usuario->id,
                    'estado' => EstadoProduccion::Borrador,
                ]);
            }

            $this->reemplazarDetalles($produccion, $datos['items']);

            return $produccion;
        });
    }

    /**
     * Guarda las cantidades finales y mueve el stock.
     *
     * @param  array<string, mixed>  $datos  Validados por ProduccionRequest.
     */
    public function completar(Produccion $produccion, User $usuario, array $datos): Produccion
    {
        return DB::transaction(function () use ($produccion, $usuario, $datos) {
            $produccion = $this->bloquearBorrador($produccion);

            if ($datos['fecha_produccion'] > now()->toDateString()) {
                throw ValidationException::withMessages([
                    'fecha_produccion' => 'No se puede completar una producción con fecha futura.',
                ]);
            }

            $produccion->fill($this->cabecera($datos))->save();
            $this->reemplazarDetalles($produccion, $datos['items']);

            $detalles = $produccion->detalles()->with(['producto', 'consumos.insumo'])->get();
            $this->verificarInsumos($produccion->sucursal_id, $detalles);

            foreach ($detalles as $detalle) {
                $costoTotal = 0.0;
                foreach ($detalle->consumos as $consumo) {
                    $real = (float) $consumo->cantidad_real;
                    if ($real <= 0) {
                        continue;
                    }
                    $costoInsumo = (float) $consumo->insumo->precio_costo;
                    $costoTotal += $real * $costoInsumo;

                    $this->inventario->registrarMovimiento(
                        $produccion->sucursal_id, $consumo->insumo_producto_id, $usuario,
                        TipoMovimientoInventario::Salida, MotivoMovimientoInventario::ProduccionConsumo,
                        $real, $costoInsumo, referencia: $produccion,
                        observaciones: "Producción #{$produccion->id} · {$detalle->producto->nombre}",
                    );
                }

                $cantidad = (float) $detalle->cantidad_producida;
                $costoUnitario = $costoTotal > 0 ? round($costoTotal / $cantidad, 4) : null;
                $detalle->update(['costo_unitario' => $costoUnitario]);

                $this->inventario->registrarMovimiento(
                    $produccion->sucursal_id, $detalle->producto_id, $usuario,
                    TipoMovimientoInventario::Entrada, MotivoMovimientoInventario::ProduccionIngreso,
                    $cantidad, $costoUnitario, referencia: $produccion,
                    observaciones: "Producción #{$produccion->id}",
                );

                // Último costo: el producto queda con el costo de esta producción.
                if ($costoUnitario !== null) {
                    $detalle->producto->update(['precio_costo' => $costoUnitario]);
                }
            }

            $produccion->fill([
                'estado' => EstadoProduccion::Completada,
                'completada_en' => now(),
                'completada_por' => $usuario->id,
            ])->save();

            return $produccion;
        });
    }

    /** Borrador: se descarta. Completada: retira lo producido y devuelve los insumos. */
    public function anular(Produccion $produccion, User $usuario, string $motivo): Produccion
    {
        return DB::transaction(function () use ($produccion, $usuario, $motivo) {
            $produccion = Produccion::whereKey($produccion->id)->lockForUpdate()->firstOrFail();

            if ($produccion->estado === EstadoProduccion::Anulada) {
                throw ValidationException::withMessages(['produccion' => 'Esta producción ya está anulada.']);
            }

            if ($produccion->estado === EstadoProduccion::Completada) {
                $detalles = $produccion->detalles()->with(['producto:id,nombre', 'consumos.insumo:id,precio_costo'])->get();

                foreach ($detalles as $detalle) {
                    try {
                        $this->inventario->registrarMovimiento(
                            $produccion->sucursal_id, $detalle->producto_id, $usuario,
                            TipoMovimientoInventario::Salida, MotivoMovimientoInventario::AnulacionProduccion,
                            (float) $detalle->cantidad_producida, $detalle->costo_unitario !== null ? (float) $detalle->costo_unitario : null,
                            referencia: $produccion, observaciones: $motivo,
                        );
                    } catch (ValidationException $e) {
                        // Parte de lo producido ya se vendió: no se puede retirar todo.
                        throw ValidationException::withMessages([
                            'produccion' => "No se puede anular: {$detalle->producto->nombre}. ".collect($e->errors())->flatten()->first(),
                        ]);
                    }

                    foreach ($detalle->consumos as $consumo) {
                        if ((float) $consumo->cantidad_real <= 0) {
                            continue;
                        }
                        $this->inventario->registrarMovimiento(
                            $produccion->sucursal_id, $consumo->insumo_producto_id, $usuario,
                            TipoMovimientoInventario::Entrada, MotivoMovimientoInventario::AnulacionProduccion,
                            (float) $consumo->cantidad_real, (float) $consumo->insumo->precio_costo,
                            referencia: $produccion, observaciones: $motivo,
                        );
                    }
                }
            }

            $produccion->fill([
                'estado' => EstadoProduccion::Anulada,
                'anulada_en' => now(),
                'anulada_por' => $usuario->id,
                'motivo_anulacion' => $motivo,
            ])->save();

            return $produccion;
        });
    }

    private function bloquearBorrador(Produccion $produccion): Produccion
    {
        $produccion = Produccion::whereKey($produccion->id)->lockForUpdate()->firstOrFail();

        if ($produccion->estado !== EstadoProduccion::Borrador) {
            throw ValidationException::withMessages([
                'produccion' => $produccion->estado === EstadoProduccion::Completada
                    ? 'Esta producción ya está completada; para corregirla, anúlala.'
                    : 'Esta producción está anulada.',
            ]);
        }

        return $produccion;
    }

    /** @param array<string, mixed> $datos */
    private function cabecera(array $datos): array
    {
        return [
            'turno' => Turno::from($datos['turno']),
            'fecha_produccion' => $datos['fecha_produccion'],
            'observaciones' => $datos['observaciones'] ?? null,
        ];
    }

    /**
     * Reemplaza productos y consumos. La cantidad teórica sale de la receta:
     * cantidad del insumo × cantidad producida / rendimiento (0 si el insumo no está en la receta).
     *
     * @param  array<int, array<string, mixed>>  $items
     */
    private function reemplazarDetalles(Produccion $produccion, array $items): void
    {
        $produccion->detalles()->delete(); // los consumos se borran en cascada

        $recetas = Receta::with('detalles')
            ->whereIn('id', array_filter(array_column($items, 'receta_id')))
            ->get()
            ->keyBy('id');

        foreach ($items as $item) {
            $cantidad = round((float) $item['cantidad_producida'], 3);
            $receta = isset($item['receta_id']) ? $recetas->get($item['receta_id']) : null;
            $teoricas = [];
            if ($receta && (float) $receta->cantidad_rendimiento > 0) {
                foreach ($receta->detalles as $d) {
                    $teoricas[$d->insumo_producto_id] = round((float) $d->cantidad * $cantidad / (float) $receta->cantidad_rendimiento, 4);
                }
            }

            $detalle = $produccion->detalles()->create([
                'receta_id' => $receta?->id,
                'producto_id' => $item['producto_id'],
                'cantidad_producida' => $cantidad,
            ]);

            foreach ($item['consumos'] ?? [] as $consumo) {
                $insumoId = (int) $consumo['insumo_producto_id'];
                $detalle->consumos()->create([
                    'insumo_producto_id' => $insumoId,
                    'cantidad_teorica' => $teoricas[$insumoId] ?? 0,
                    'cantidad_real' => round((float) $consumo['cantidad_real'], 4),
                ]);
            }
        }
    }

    /**
     * Comprueba que alcancen todos los insumos (sumando lo que usa cada producto)
     * y avisa de todos los que faltan a la vez.
     *
     * @param  Collection<int, DetalleProduccion>  $detalles
     */
    private function verificarInsumos(int $sucursalId, $detalles): void
    {
        $necesario = [];
        foreach ($detalles as $detalle) {
            foreach ($detalle->consumos as $consumo) {
                $necesario[$consumo->insumo_producto_id] = ($necesario[$consumo->insumo_producto_id] ?? 0) + (float) $consumo->cantidad_real;
            }
        }
        $necesario = array_filter($necesario, fn ($c) => $c > 0);
        if (! $necesario) {
            return;
        }

        $stock = StockSucursal::where('sucursal_id', $sucursalId)
            ->whereIn('producto_id', array_keys($necesario))
            ->lockForUpdate()
            ->pluck('cantidad', 'producto_id');
        $nombres = Producto::whereIn('id', array_keys($necesario))->pluck('nombre', 'id');

        $faltan = [];
        foreach ($necesario as $insumoId => $cantidad) {
            $hay = (float) ($stock[$insumoId] ?? 0);
            if ($hay + 0.00001 < $cantidad) {
                $faltan[] = sprintf('%s (hay %s, se necesita %s)', $nombres[$insumoId], $this->formatear($hay), $this->formatear($cantidad));
            }
        }

        if ($faltan) {
            throw ValidationException::withMessages([
                'produccion' => 'No alcanzan los insumos: '.implode('; ', $faltan).'.',
            ]);
        }
    }

    private function formatear(float $valor): string
    {
        return rtrim(rtrim(number_format($valor, 4, '.', ''), '0'), '.');
    }
}
