<?php

namespace Tests\Feature;

use App\Models\Compra;
use App\Models\Producto;
use App\Models\Proveedor;
use App\Models\StockSucursal;
use App\Models\Sucursal;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ComprasApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private Sucursal $suc01;

    private Proveedor $proveedor;

    private Producto $harina;   // insumo, gravado

    private Producto $gaseosa;  // producto terminado, gravado

    protected function setUp(): void
    {
        parent::setUp();

        $this->suc01 = Sucursal::where('codigo', 'SUC-01')->firstOrFail();
        $this->proveedor = Proveedor::where('numero_documento', '20111111111')->firstOrFail();
        $this->harina = Producto::where('sku', 'INS-HAR-50')->firstOrFail();
        $this->gaseosa = Producto::where('sku', 'PROD-GAS-60')->firstOrFail();
    }

    private function usuario(string $username): User
    {
        return User::where('username', $username)->firstOrFail();
    }

    private function stock(Producto $producto, ?Sucursal $sucursal = null): float
    {
        return (float) StockSucursal::where('producto_id', $producto->id)
            ->where('sucursal_id', ($sucursal ?? $this->suc01)->id)
            ->value('cantidad');
    }

    /** @param array<string, mixed> $cambios */
    private function datosCompra(array $cambios = []): array
    {
        return $cambios + [
            'proveedor_id' => $this->proveedor->id,
            'tipo_comprobante' => 'factura',
            'serie_comprobante' => 'f001',
            'numero_comprobante' => '123',
            'condicion_pago' => 'contado',
            'metodo_pago' => 'transferencia',
            'items' => [
                ['producto_id' => $this->harina->id, 'cantidad' => 2, 'costo_unitario' => 118],
                ['producto_id' => $this->gaseosa->id, 'cantidad' => 24, 'costo_unitario' => 2.95],
            ],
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

    public function test_solo_quien_gestiona_compras_accede(): void
    {
        Sanctum::actingAs($this->usuario('LPEREZ')); // cajero
        $this->getJson('/api/compras')->assertForbidden();
        $this->getJson('/api/proveedores')->assertForbidden();

        Sanctum::actingAs($this->usuario('MGONZALEZ')); // supervisor
        $this->getJson('/api/compras')->assertOk();
        $this->getJson('/api/proveedores')->assertOk()->assertJsonCount(3, 'data');
    }

    public function test_crud_de_proveedores(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ'));

        $id = $this->postJson('/api/proveedores', [
            'nombre' => ' huevos la granja ',
            'tipo_documento' => 'ruc',
            'numero_documento' => '20444444444',
            'telefono' => '',
        ])->assertCreated()
            ->assertJsonPath('data.nombre', 'HUEVOS LA GRANJA')
            ->assertJsonPath('data.telefono', null)
            ->json('data.id');

        $this->postJson('/api/proveedores', ['nombre' => 'Otro', 'tipo_documento' => 'ruc', 'numero_documento' => '20444444444'])
            ->assertUnprocessable()->assertJsonValidationErrors('numero_documento');
        $this->postJson('/api/proveedores', ['nombre' => 'Otro', 'tipo_documento' => 'ruc', 'numero_documento' => '123'])
            ->assertUnprocessable()->assertJsonValidationErrors('numero_documento');

        $this->getJson('/api/proveedores?q=granja')->assertOk()->assertJsonPath('data.0.id', $id);

        $this->patchJson("/api/proveedores/{$id}/estado", ['activo' => false])->assertOk()->assertJsonPath('data.activo', false);
        $this->assertNotContains($id, collect($this->getJson('/api/proveedores')->json('data'))->pluck('id'));
        $this->assertContains($id, collect($this->getJson('/api/proveedores?estado=inactivos')->json('data'))->pluck('id'));
    }

    public function test_registrar_compra_suma_stock_actualiza_costo_y_separa_igv(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ'));

        $this->postJson('/api/compras', $this->datosCompra())
            ->assertCreated()
            ->assertJsonPath('data.documento', 'F001-123')
            ->assertJsonPath('data.total', 306.8)        // 2 x 118 + 24 x 2.95
            ->assertJsonPath('data.igv', 46.8)           // 306.80 - 306.80 / 1.18
            ->assertJsonPath('data.subtotal', 260)
            ->assertJsonPath('data.pagada', true)
            ->assertJsonPath('data.sucursal.id', $this->suc01->id)
            ->assertJsonCount(2, 'data.detalles');

        $this->assertSame(2.0, $this->stock($this->harina));
        $this->assertSame(24.0, $this->stock($this->gaseosa));
        $this->assertSame(118.0, (float) $this->harina->fresh()->precio_costo);   // último costo
        $this->assertSame(2.95, (float) $this->gaseosa->fresh()->precio_costo);

        // Kardex con motivo "compra".
        $this->getJson("/api/productos/{$this->harina->id}/movimientos")
            ->assertJsonPath('data.0.motivo', 'compra')
            ->assertJsonPath('data.0.cantidad', 2);

        // El mismo comprobante del mismo proveedor no se registra dos veces.
        $this->postJson('/api/compras', $this->datosCompra(['serie_comprobante' => 'F001']))
            ->assertUnprocessable()->assertJsonValidationErrors('numero_comprobante');

        // Una nota de venta no separa IGV.
        $this->postJson('/api/compras', $this->datosCompra(['tipo_comprobante' => 'nota_venta', 'numero_comprobante' => '9']))
            ->assertCreated()->assertJsonPath('data.igv', 0)->assertJsonPath('data.subtotal', 306.8);
    }

    public function test_validaciones_de_la_compra(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ'));

        $this->postJson('/api/compras', $this->datosCompra(['proveedor_id' => null, 'numero_comprobante' => null, 'items' => []]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['proveedor_id', 'numero_comprobante', 'items']);

        $this->postJson('/api/compras', $this->datosCompra(['metodo_pago' => null]))
            ->assertUnprocessable()->assertJsonValidationErrors('metodo_pago');

        $this->postJson('/api/compras', $this->datosCompra(['pagado_desde_caja' => true]))
            ->assertUnprocessable()->assertJsonValidationErrors('pagado_desde_caja');

        $this->postJson('/api/compras', $this->datosCompra(['fecha_compra' => now()->addDay()->toDateString()]))
            ->assertUnprocessable()->assertJsonValidationErrors('fecha_compra');

        // Sin comprobante: no necesita proveedor ni número.
        $this->postJson('/api/compras', $this->datosCompra([
            'tipo_comprobante' => 'sin_comprobante', 'proveedor_id' => null, 'numero_comprobante' => null,
        ]))->assertCreated()->assertJsonPath('data.numero_comprobante', null);

        // El gerente debe elegir la sucursal.
        Sanctum::actingAs($this->usuario('CATARAMA'));
        $this->postJson('/api/compras', $this->datosCompra(['numero_comprobante' => '555']))
            ->assertUnprocessable()->assertJsonValidationErrors('sucursal_id');
    }

    public function test_pago_en_efectivo_desde_la_caja(): void
    {
        $datos = $this->datosCompra(['metodo_pago' => 'efectivo', 'pagado_desde_caja' => true]);

        // Sin caja abierta no se puede pagar desde la caja.
        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $this->postJson('/api/compras', $datos)->assertUnprocessable()->assertJsonValidationErrors('caja');

        // Con poco efectivo tampoco (y no se registra nada).
        $this->abrirCaja(100);
        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $this->postJson('/api/compras', $datos)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('pagado_desde_caja');
        $this->assertSame(0, Compra::count());
        $this->assertSame(0.0, $this->stock($this->harina));

        // Una compra chica sí sale de la caja.
        $id = $this->postJson('/api/compras', $this->datosCompra([
            'metodo_pago' => 'efectivo',
            'pagado_desde_caja' => true,
            'items' => [['producto_id' => $this->gaseosa->id, 'cantidad' => 10, 'costo_unitario' => 3]],
        ]))->assertCreated()->assertJsonPath('data.pagado_desde_caja', true)->json('data.id');
        $this->assertSame(70.0, $this->saldoEfectivoCaja());

        // Efectivo sin marcar "desde la caja": no toca la caja.
        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $this->postJson('/api/compras', $this->datosCompra([
            'numero_comprobante' => '124', 'metodo_pago' => 'efectivo',
            'items' => [['producto_id' => $this->gaseosa->id, 'cantidad' => 10, 'costo_unitario' => 3]],
        ]))->assertCreated()->assertJsonPath('data.pagado_desde_caja', false);
        $this->assertSame(70.0, $this->saldoEfectivoCaja());

        // Anular devuelve el dinero a la caja y retira el stock.
        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $this->postJson("/api/compras/{$id}/anular", ['motivo' => 'Error de registro'])
            ->assertOk()->assertJsonPath('data.estado', 'anulada');
        $this->assertSame(100.0, $this->saldoEfectivoCaja());
        $this->assertSame(10.0, $this->stock($this->gaseosa));
    }

    public function test_compra_a_credito_y_pago_posterior(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ'));

        $id = $this->postJson('/api/compras', $this->datosCompra([
            'condicion_pago' => 'credito',
            'metodo_pago' => null,
            'fecha_vencimiento' => now()->addDays(15)->toDateString(),
        ]))->assertCreated()
            ->assertJsonPath('data.pagada', false)
            ->assertJsonPath('data.metodo_pago', null)
            ->json('data.id');

        $this->getJson('/api/compras?por_pagar=1')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('resumen.por_pagar_cantidad', 1)
            ->assertJsonPath('resumen.por_pagar_total', 306.8)
            ->assertJsonPath('resumen.vencidas_cantidad', 0);

        $this->postJson("/api/compras/{$id}/pagar", ['metodo_pago' => 'transferencia'])
            ->assertOk()
            ->assertJsonPath('data.pagada', true)
            ->assertJsonPath('data.metodo_pago', 'transferencia');
        $this->postJson("/api/compras/{$id}/pagar", ['metodo_pago' => 'transferencia'])
            ->assertUnprocessable()->assertJsonValidationErrors('compra');

        $this->getJson('/api/compras?por_pagar=1')->assertJsonCount(0, 'data')->assertJsonPath('resumen.por_pagar_total', 0);
    }

    public function test_no_se_anula_si_lo_comprado_ya_se_uso_y_se_puede_volver_a_registrar_el_comprobante(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $id = $this->postJson('/api/compras', $this->datosCompra())->assertCreated()->json('data.id');

        // Se retira 1 saco (merma): ya no están los 2 que entraron.
        $this->postJson("/api/productos/{$this->harina->id}/ajustes", [
            'tipo' => 'salida', 'motivo' => 'merma', 'cantidad' => 1,
        ])->assertCreated();

        $this->postJson("/api/compras/{$id}/anular", ['motivo' => 'Devolución'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('compra');
        $this->assertSame(24.0, $this->stock($this->gaseosa)); // nada cambió

        // Repuesto el saco, se puede anular; luego el mismo comprobante se registra otra vez.
        $this->postJson("/api/productos/{$this->harina->id}/ajustes", [
            'tipo' => 'entrada', 'motivo' => 'ajuste_manual', 'cantidad' => 1, 'observaciones' => 'Se encontró',
        ])->assertCreated();
        $this->postJson("/api/compras/{$id}/anular", ['motivo' => 'Devolución'])->assertOk();
        $this->assertSame(0.0, $this->stock($this->harina));

        $this->postJson('/api/compras', $this->datosCompra())->assertCreated();
    }

    public function test_otra_sucursal_no_ve_ni_opera_la_compra(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $id = $this->postJson('/api/compras', $this->datosCompra())->assertCreated()->json('data.id');

        Sanctum::actingAs($this->usuario('LMARTINEZ')); // supervisor de SUC-02
        $this->getJson("/api/compras/{$id}")->assertForbidden();
        $this->postJson("/api/compras/{$id}/anular", ['motivo' => 'x x x'])->assertForbidden();
        $this->getJson('/api/compras')->assertJsonCount(0, 'data');

        Sanctum::actingAs($this->usuario('CATARAMA')); // gerente: ve todo
        $this->getJson("/api/compras/{$id}")->assertOk();
        $this->getJson('/api/compras')->assertJsonCount(1, 'data');
    }
}
