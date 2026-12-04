<?php

namespace App\Services;

use App\Enums\CategoriaMovimientoCaja;
use App\Enums\EstadoSesionCaja;
use App\Enums\MetodoPago;
use App\Enums\TipoMovimientoCaja;
use App\Enums\Turno;
use App\Models\MovimientoCaja;
use App\Models\SesionCaja;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Caja por turno: una sesión abierta por sucursal. Todo el dinero que entra o sale
 * queda en `movimientos_caja`; el saldo de cada método se calcula desde ahí.
 */
class CajaService
{
    /** Sesión abierta de la sucursal, o null. */
    public function sesionAbierta(int $sucursalId): ?SesionCaja
    {
        return SesionCaja::abierta()->where('sucursal_id', $sucursalId)->first();
    }

    /** Igual que sesionAbierta() pero falla con un mensaje claro si no hay caja abierta. */
    public function sesionAbiertaOFallar(int $sucursalId): SesionCaja
    {
        return $this->sesionAbierta($sucursalId) ?? throw ValidationException::withMessages([
            'caja' => 'No hay una caja abierta en esta sucursal. Abre la caja antes de cobrar.',
        ]);
    }

    /**
     * Caja abierta de la sucursal (bloqueada) con efectivo suficiente para pagar $monto.
     * Usado al pagar compras o gastos con dinero de la caja.
     *
     * @param  string  $que  "la compra", "el gasto"… para el mensaje.
     */
    public function sesionConEfectivo(int $sucursalId, float $monto, string $que): SesionCaja
    {
        $sesion = SesionCaja::whereKey($this->sesionAbiertaOFallar($sucursalId)->id)
            ->lockForUpdate()
            ->firstOrFail();

        $disponible = $this->resumen($sesion)[MetodoPago::Efectivo->value]['saldo'];
        if ($disponible + 0.001 < $monto) {
            throw ValidationException::withMessages([
                'pagado_desde_caja' => sprintf(
                    'No hay suficiente efectivo en la caja: hay S/ %s y %s es de S/ %s.',
                    number_format($disponible, 2), $que, number_format($monto, 2),
                ),
            ]);
        }

        return $sesion;
    }

    public function abrir(User $usuario, int $sucursalId, Turno $turno, float $montoInicial, ?string $observaciones = null): SesionCaja
    {
        if ($this->sesionAbierta($sucursalId)) {
            throw ValidationException::withMessages([
                'caja' => 'Ya hay una caja abierta en esta sucursal. Ciérrala antes de abrir otra.',
            ]);
        }

        try {
            return DB::transaction(function () use ($usuario, $sucursalId, $turno, $montoInicial, $observaciones) {
                $sesion = SesionCaja::create([
                    'sucursal_id' => $sucursalId,
                    'user_id' => $usuario->id,
                    'turno' => $turno,
                    'fecha_sesion' => now()->toDateString(),
                    'monto_inicial' => $montoInicial,
                    'estado' => EstadoSesionCaja::Abierta,
                    'abierta_en' => now(),
                    'observaciones' => $observaciones,
                ]);

                if ($montoInicial > 0) {
                    $this->registrarMovimiento(
                        $sesion, $usuario, TipoMovimientoCaja::Ingreso, CategoriaMovimientoCaja::Apertura,
                        MetodoPago::Efectivo, $montoInicial, descripcion: 'Fondo inicial de caja',
                    );
                }

                return $sesion;
            });
        } catch (QueryException) {
            // Dos aperturas simultáneas: el índice único parcial deja pasar solo una.
            throw ValidationException::withMessages([
                'caja' => 'Ya hay una caja abierta en esta sucursal.',
            ]);
        }
    }

    public function registrarMovimiento(
        SesionCaja $sesion,
        User $usuario,
        TipoMovimientoCaja $tipo,
        CategoriaMovimientoCaja $categoria,
        MetodoPago $metodo,
        float $monto,
        ?string $codigoOperacion = null,
        ?Model $referencia = null,
        ?string $descripcion = null,
    ): MovimientoCaja {
        if (! $sesion->estaAbierta()) {
            throw ValidationException::withMessages(['caja' => 'La caja ya está cerrada.']);
        }

        return MovimientoCaja::create([
            'sesion_caja_id' => $sesion->id,
            'sucursal_id' => $sesion->sucursal_id,
            'user_id' => $usuario->id,
            'tipo' => $tipo,
            'categoria' => $categoria,
            'metodo_pago' => $metodo,
            'monto' => round($monto, 2),
            'codigo_operacion' => $codigoOperacion,
            'referencia_tipo' => $referencia?->getMorphClass(),
            'referencia_id' => $referencia?->getKey(),
            'descripcion' => $descripcion,
        ]);
    }

    /**
     * Saldo esperado por método (ingresos - egresos), con todos los métodos presentes.
     *
     * @return array<string, array{ingresos: float, egresos: float, saldo: float}>
     */
    public function resumen(SesionCaja $sesion): array
    {
        $totales = $sesion->movimientos()
            ->selectRaw('metodo_pago, tipo, SUM(monto) as total')
            ->groupBy('metodo_pago', 'tipo')
            ->get();

        $resumen = [];
        foreach (MetodoPago::cases() as $metodo) {
            $total = fn (TipoMovimientoCaja $tipo) => (float) $totales
                ->first(fn ($t) => $t->metodo_pago === $metodo && $t->tipo === $tipo)?->total;
            $ingresos = $total(TipoMovimientoCaja::Ingreso);
            $egresos = $total(TipoMovimientoCaja::Egreso);

            $resumen[$metodo->value] = [
                'ingresos' => round($ingresos, 2),
                'egresos' => round($egresos, 2),
                'saldo' => round($ingresos - $egresos, 2),
            ];
        }

        return $resumen;
    }

    /**
     * Cierra la caja con el conteo declarado de cada método.
     *
     * @param  array<string, float>  $declarados  metodo_pago => monto contado
     */
    public function cerrar(SesionCaja $sesion, User $usuario, array $declarados, ?string $observaciones = null): SesionCaja
    {
        return DB::transaction(function () use ($sesion, $usuario, $declarados, $observaciones) {
            $sesion = SesionCaja::whereKey($sesion->id)->lockForUpdate()->firstOrFail();

            if (! $sesion->estaAbierta()) {
                throw ValidationException::withMessages(['caja' => 'La caja ya está cerrada.']);
            }

            foreach ($this->resumen($sesion) as $metodo => $totales) {
                $declarado = round((float) ($declarados[$metodo] ?? 0), 2);
                $sesion->arqueos()->create([
                    'metodo_pago' => $metodo,
                    'monto_sistema' => $totales['saldo'],
                    'monto_declarado' => $declarado,
                    'diferencia' => round($declarado - $totales['saldo'], 2),
                ]);

                if ($metodo === MetodoPago::Efectivo->value) {
                    $sesion->efectivo_sistema = $totales['saldo'];
                    $sesion->efectivo_declarado = $declarado;
                    $sesion->diferencia_efectivo = round($declarado - $totales['saldo'], 2);
                }
            }

            $sesion->fill([
                'estado' => EstadoSesionCaja::Cerrada,
                'cerrada_en' => now(),
                'cerrada_por' => $usuario->id,
                'observaciones' => trim(implode("\n", array_filter([$sesion->observaciones, $observaciones]))) ?: null,
            ])->save();

            return $sesion;
        });
    }
}
