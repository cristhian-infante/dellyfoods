<?php

namespace App\Services;

use App\Enums\MotivoMovimientoInventario;
use App\Enums\TipoMovimientoInventario;
use App\Models\MovimientoInventario;
use App\Models\StockSucursal;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Único punto donde cambia el stock. Cada cambio actualiza `stock_sucursales`
 * y registra su movimiento en el kardex dentro de la misma transacción.
 */
class InventarioService
{
    /**
     * @param  float  $cantidad  Siempre positiva; el sentido lo da $tipo.
     * @param  Model|null  $referencia  Documento que origina el movimiento (venta, compra, producción...).
     *
     * @throws ValidationException si la salida deja el stock en negativo.
     */
    public function registrarMovimiento(
        int $sucursalId,
        int $productoId,
        User $usuario,
        TipoMovimientoInventario $tipo,
        MotivoMovimientoInventario $motivo,
        float $cantidad,
        ?float $costoUnitario = null,
        ?Model $referencia = null,
        ?string $observaciones = null,
    ): MovimientoInventario {
        if ($cantidad <= 0) {
            throw ValidationException::withMessages([
                'cantidad' => 'La cantidad debe ser mayor a cero.',
            ]);
        }

        return DB::transaction(function () use (
            $sucursalId, $productoId, $usuario, $tipo, $motivo, $cantidad, $costoUnitario, $referencia, $observaciones
        ) {
            StockSucursal::firstOrCreate(
                ['sucursal_id' => $sucursalId, 'producto_id' => $productoId],
                ['cantidad' => 0],
            );

            // Bloquea la fila para que dos operaciones simultáneas no pisen el saldo.
            $stock = StockSucursal::where('sucursal_id', $sucursalId)
                ->where('producto_id', $productoId)
                ->lockForUpdate()
                ->firstOrFail();

            $saldoActual = (float) $stock->cantidad;
            $nuevoSaldo = $tipo === TipoMovimientoInventario::Salida
                ? $saldoActual - $cantidad
                : $saldoActual + $cantidad;

            if ($nuevoSaldo < 0) {
                throw ValidationException::withMessages([
                    'cantidad' => sprintf(
                        'Stock insuficiente: hay %s y se intenta retirar %s.',
                        $this->formatear($saldoActual),
                        $this->formatear($cantidad),
                    ),
                ]);
            }

            $stock->update(['cantidad' => $nuevoSaldo]);

            return MovimientoInventario::create([
                'sucursal_id' => $sucursalId,
                'producto_id' => $productoId,
                'user_id' => $usuario->id,
                'tipo' => $tipo,
                'motivo' => $motivo,
                'cantidad' => $cantidad,
                'saldo_posterior' => $nuevoSaldo,
                'costo_unitario' => $costoUnitario,
                'referencia_tipo' => $referencia?->getMorphClass(),
                'referencia_id' => $referencia?->getKey(),
                'observaciones' => $observaciones,
            ]);
        });
    }

    private function formatear(float $valor): string
    {
        return rtrim(rtrim(number_format($valor, 3, '.', ''), '0'), '.');
    }
}
