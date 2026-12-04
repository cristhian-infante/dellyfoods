<?php

namespace App\Services;

use App\Enums\CategoriaGasto;
use App\Enums\CategoriaMovimientoCaja;
use App\Enums\MetodoPago;
use App\Enums\TipoMovimientoCaja;
use App\Models\Gasto;
use App\Models\SesionCaja;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Gastos operativos.
 * - Registrar: si se pagó en efectivo con dinero de la caja, registra el egreso en la caja abierta
 *   (exige que alcance el efectivo).
 * - Anular: queda en el historial con motivo; si salió de la caja, se devuelve a la caja abierta.
 */
class GastoService
{
    public function __construct(private readonly CajaService $caja) {}

    /** @param array<string, mixed> $datos Validados por GastoRequest. */
    public function registrar(User $usuario, int $sucursalId, array $datos): Gasto
    {
        return DB::transaction(function () use ($usuario, $sucursalId, $datos) {
            $metodo = MetodoPago::from($datos['metodo_pago']);
            $desdeCaja = $metodo === MetodoPago::Efectivo && (bool) ($datos['pagado_desde_caja'] ?? false);
            $monto = round((float) $datos['monto'], 2);
            $sesion = $desdeCaja ? $this->caja->sesionConEfectivo($sucursalId, $monto, 'el gasto') : null;

            $gasto = Gasto::create([
                'sucursal_id' => $sucursalId,
                'user_id' => $usuario->id,
                'sesion_caja_id' => $sesion?->id,
                'categoria' => CategoriaGasto::from($datos['categoria']),
                'metodo_pago' => $metodo,
                'pagado_desde_caja' => $desdeCaja,
                'monto' => $monto,
                'fecha_gasto' => $datos['fecha_gasto'],
                'numero_comprobante' => $datos['numero_comprobante'] ?? null,
                'descripcion' => $datos['descripcion'],
            ]);

            if ($sesion) {
                $this->caja->registrarMovimiento(
                    $sesion, $usuario, TipoMovimientoCaja::Egreso, $this->categoriaCaja($gasto),
                    MetodoPago::Efectivo, $monto, referencia: $gasto,
                    descripcion: 'Gasto: '.$gasto->descripcion,
                );
            }

            return $gasto;
        });
    }

    public function anular(Gasto $gasto, User $usuario, string $motivo): Gasto
    {
        return DB::transaction(function () use ($gasto, $usuario, $motivo) {
            $gasto = Gasto::whereKey($gasto->id)->lockForUpdate()->firstOrFail();

            if ($gasto->estaAnulado()) {
                throw ValidationException::withMessages(['gasto' => 'Este gasto ya está anulado.']);
            }

            if ($gasto->pagado_desde_caja) {
                $sesion = SesionCaja::whereKey($this->caja->sesionAbiertaOFallar($gasto->sucursal_id)->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                $this->caja->registrarMovimiento(
                    $sesion, $usuario, TipoMovimientoCaja::Ingreso, $this->categoriaCaja($gasto),
                    MetodoPago::Efectivo, (float) $gasto->monto, referencia: $gasto,
                    descripcion: 'Anulación gasto: '.$gasto->descripcion,
                );
            }

            $gasto->fill([
                'anulado_en' => now(),
                'anulado_por' => $usuario->id,
                'motivo_anulacion' => $motivo,
            ])->save();

            return $gasto;
        });
    }

    /** En la caja, la planilla tiene su propia categoría; lo demás es "gasto". */
    private function categoriaCaja(Gasto $gasto): CategoriaMovimientoCaja
    {
        return $gasto->categoria === CategoriaGasto::Planilla
            ? CategoriaMovimientoCaja::Planilla
            : CategoriaMovimientoCaja::Gasto;
    }
}
