<?php

namespace Tests\Feature;

use App\Models\Gasto;
use App\Models\MovimientoCaja;
use App\Models\Sucursal;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GastosApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private function usuario(string $username): User
    {
        return User::where('username', $username)->firstOrFail();
    }

    /** @param array<string, mixed> $cambios */
    private function datos(array $cambios = []): array
    {
        return $cambios + [
            'categoria' => 'servicios',
            'descripcion' => 'Recibo de luz',
            'monto' => 50,
            'metodo_pago' => 'transferencia',
        ];
    }

    private function abrirCaja(float $monto): void
    {
        Sanctum::actingAs($this->usuario('LPEREZ'));
        $this->postJson('/api/caja/abrir', ['turno' => 'manana', 'monto_inicial' => $monto])->assertCreated();
    }

    private function saldoEfectivoCaja(): float
    {
        Sanctum::actingAs($this->usuario('LPEREZ'));

        return (float) $this->getJson('/api/caja/actual')->json('data.resumen.efectivo.saldo');
    }

    public function test_permisos(): void
    {
        Sanctum::actingAs($this->usuario('AVENDEDORA'));
        $this->getJson('/api/gastos')->assertForbidden();
        $this->postJson('/api/gastos', $this->datos())->assertForbidden();

        // El cajero registra y ve, pero no anula.
        Sanctum::actingAs($this->usuario('LPEREZ'));
        $id = $this->postJson('/api/gastos', $this->datos())
            ->assertCreated()
            ->assertJsonPath('data.fecha_gasto', now()->toDateString())
            ->json('data.id');
        $this->getJson('/api/gastos')->assertOk()->assertJsonCount(1, 'data');
        $this->postJson("/api/gastos/{$id}/anular", ['motivo' => 'Error'])->assertForbidden();
    }

    public function test_validaciones(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $this->postJson('/api/gastos', $this->datos([
            'monto' => 0,
            'categoria' => 'fiesta',
            'fecha_gasto' => now()->addDay()->toDateString(),
        ]))->assertUnprocessable()->assertJsonValidationErrors(['monto', 'categoria', 'fecha_gasto']);

        // Solo el efectivo puede salir de la caja.
        $this->postJson('/api/gastos', $this->datos(['pagado_desde_caja' => true]))
            ->assertUnprocessable()->assertJsonValidationErrors('pagado_desde_caja');

        // El gerente debe elegir la sucursal.
        Sanctum::actingAs($this->usuario('CATARAMA'));
        $this->postJson('/api/gastos', $this->datos())
            ->assertUnprocessable()->assertJsonValidationErrors('sucursal_id');
    }

    public function test_gasto_desde_la_caja_y_anulacion_devuelve_el_dinero(): void
    {
        $datos = $this->datos(['metodo_pago' => 'efectivo', 'pagado_desde_caja' => true, 'monto' => 30]);

        // Sin caja abierta.
        Sanctum::actingAs($this->usuario('LPEREZ'));
        $this->postJson('/api/gastos', $datos)->assertUnprocessable()->assertJsonValidationErrors('caja');

        // Con poco efectivo.
        $this->abrirCaja(20);
        $this->postJson('/api/gastos', $datos)->assertUnprocessable()->assertJsonValidationErrors('pagado_desde_caja');
        $this->assertSame(0, Gasto::count());

        $id = $this->postJson('/api/gastos', ['monto' => 15] + $datos)
            ->assertCreated()->assertJsonPath('data.pagado_desde_caja', true)->json('data.id');
        $this->assertSame(5.0, $this->saldoEfectivoCaja());

        // La planilla usa su propia categoría en la caja.
        $this->postJson('/api/gastos', ['monto' => 5, 'categoria' => 'planilla'] + $datos)->assertCreated();
        $this->assertSame(0.0, $this->saldoEfectivoCaja());
        $this->assertSame(1, MovimientoCaja::where('categoria', 'planilla')->count());

        // Efectivo sin "desde la caja": no toca la caja.
        $this->postJson('/api/gastos', $this->datos(['metodo_pago' => 'efectivo']))->assertCreated();
        $this->assertSame(0.0, $this->saldoEfectivoCaja());

        // Anular devuelve el dinero; no se puede anular dos veces.
        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $this->postJson("/api/gastos/{$id}/anular", ['motivo' => 'Duplicado'])
            ->assertOk()
            ->assertJsonPath('data.anulado', true)
            ->assertJsonPath('data.motivo_anulacion', 'Duplicado');
        $this->assertSame(15.0, $this->saldoEfectivoCaja());

        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $this->postJson("/api/gastos/{$id}/anular", ['motivo' => 'Otra vez'])
            ->assertUnprocessable()->assertJsonValidationErrors('gasto');
    }

    public function test_listado_filtros_y_resumen(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $this->postJson('/api/gastos', $this->datos(['monto' => 100]))->assertCreated();
        $this->postJson('/api/gastos', $this->datos(['monto' => 40, 'categoria' => 'limpieza', 'descripcion' => 'Lejía']))->assertCreated();
        $anular = $this->postJson('/api/gastos', $this->datos(['monto' => 999, 'categoria' => 'otros']))->json('data.id');
        $this->postJson("/api/gastos/{$anular}/anular", ['motivo' => 'Error'])->assertOk();

        $this->getJson('/api/gastos')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('resumen.total', 140)
            ->assertJsonPath('resumen.por_categoria.0.categoria', 'servicios');

        $this->getJson('/api/gastos?estado=anulados')->assertJsonCount(1, 'data');
        $this->getJson('/api/gastos?categoria=limpieza')->assertJsonCount(1, 'data');
        $this->getJson('/api/gastos?q=lej')->assertJsonCount(1, 'data');
    }

    public function test_otra_sucursal_no_ve_ni_anula(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $id = $this->postJson('/api/gastos', $this->datos())->json('data.id');

        Sanctum::actingAs($this->usuario('LMARTINEZ'));
        $this->getJson('/api/gastos')->assertJsonCount(0, 'data');
        $this->postJson("/api/gastos/{$id}/anular", ['motivo' => 'No'])->assertForbidden();

        // El gerente ve todas y registra eligiendo la sucursal.
        Sanctum::actingAs($this->usuario('CATARAMA'));
        $suc02 = Sucursal::where('codigo', 'SUC-02')->value('id');
        $this->postJson('/api/gastos', $this->datos(['sucursal_id' => $suc02]))->assertCreated();
        $this->getJson('/api/gastos')->assertJsonCount(2, 'data');
        $this->getJson("/api/gastos?sucursal_id={$suc02}")->assertJsonCount(1, 'data');
    }
}
