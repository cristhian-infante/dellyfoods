<?php

namespace Tests\Feature;

use App\Enums\MotivoMovimientoInventario;
use App\Enums\TipoMovimientoInventario;
use App\Models\Producto;
use App\Models\StockSucursal;
use App\Models\Sucursal;
use App\Models\User;
use App\Models\Venta;
use App\Services\InventarioService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private Sucursal $suc01;

    private Producto $torta;

    private Producto $pan;

    protected function setUp(): void
    {
        parent::setUp();

        $this->suc01 = Sucursal::where('codigo', 'SUC-01')->firstOrFail();
        $this->torta = Producto::where('sku', 'PROD-TOR-03')->firstOrFail(); // S/ 75, costo 42, mínimo 3
        $this->pan = Producto::where('sku', 'PROD-PAN-01')->firstOrFail();   // S/ 0.30, costo 0.12, mínimo 100

        foreach ([[$this->torta, 5], [$this->pan, 100]] as [$producto, $cantidad]) {
            app(InventarioService::class)->registrarMovimiento(
                $this->suc01->id, $producto->id, $this->usuario('CATARAMA'),
                TipoMovimientoInventario::Entrada, MotivoMovimientoInventario::InventarioInicial, $cantidad,
            );
        }
    }

    private function usuario(string $username): User
    {
        return User::where('username', $username)->firstOrFail();
    }

    /** Pedido de 2 tortas + 10 panes (153.00), cobrado 100 efectivo + 53 Yape. */
    private function venderYCobrar(): int
    {
        Sanctum::actingAs($this->usuario('LPEREZ'));
        $this->postJson('/api/caja/abrir', ['turno' => 'manana', 'monto_inicial' => 50])->assertCreated();

        Sanctum::actingAs($this->usuario('AVENDEDORA'));
        $id = $this->postJson('/api/ventas', ['items' => [
            ['producto_id' => $this->torta->id, 'cantidad' => 2],
            ['producto_id' => $this->pan->id, 'cantidad' => 10],
        ]])->assertCreated()->json('data.id');

        Sanctum::actingAs($this->usuario('LPEREZ'));
        $this->postJson("/api/ventas/{$id}/cobrar", [
            'tipo_comprobante' => 'ticket',
            'pagos' => [
                ['metodo_pago' => 'efectivo', 'monto' => 100, 'monto_recibido' => 100],
                ['metodo_pago' => 'yape_plin', 'monto' => 53, 'codigo_operacion' => 'OP1'],
            ],
        ])->assertOk();

        return $id;
    }

    public function test_gerente_ve_ventas_ganancia_y_todas_las_cajas(): void
    {
        $this->venderYCobrar();

        Sanctum::actingAs($this->usuario('CATARAMA'));
        $data = $this->getJson('/api/dashboard')->assertOk()->json('data');

        $this->assertSame(153.0, (float) $data['ventas']['hoy']['total']);
        $this->assertSame(1, $data['ventas']['hoy']['tickets']);
        $this->assertSame(0.0, (float) $data['ventas']['ayer']['total']);
        $this->assertCount(7, $data['ventas']['ultimos_dias']);
        $this->assertSame(today()->toDateString(), end($data['ventas']['ultimos_dias'])['fecha']);

        $metodos = collect($data['ventas']['por_metodo'])->pluck('total', 'metodo_pago');
        $this->assertSame(100.0, (float) $metodos['efectivo']);
        $this->assertSame(53.0, (float) $metodos['yape_plin']);
        $this->assertSame('Torta Tres Leches', $data['ventas']['mas_vendidos'][0]['descripcion']);

        // Costo: 2 × 42 + 10 × 0.12 = 85.20 → ganancia 67.80
        $this->assertSame(85.2, (float) $data['ventas']['ganancia']['costo']);
        $this->assertSame(67.8, (float) $data['ventas']['ganancia']['ganancia']);

        // Sin sucursal elegida: las cajas de todas las sucursales activas.
        $this->assertCount(Sucursal::where('activo', true)->count(), $data['cajas']);
        $caja01 = collect($data['cajas'])->firstWhere('sucursal_id', $this->suc01->id);
        $this->assertTrue($caja01['abierta']);
        $this->assertSame(150.0, (float) $caja01['sesion']['efectivo']); // 50 inicial + 100

        // Stock bajo con "todas": una alerta por sucursal con SU stock (no la suma).
        $this->assertNotEmpty($data['stock_bajo']['productos']);
        foreach ($data['stock_bajo']['productos'] as $alerta) {
            $enSucursal = (float) StockSucursal::where('sucursal_id', $alerta['sucursal_id'])
                ->where('producto_id', $alerta['id'])->value('cantidad');
            $this->assertSame($enSucursal, (float) $alerta['stock'], $alerta['nombre'].' en '.$alerta['sucursal']);
            $this->assertLessThanOrEqual($alerta['stock_minimo'], $alerta['stock']);
        }

        // Filtrando otra sucursal no aparecen las ventas de SUC-01.
        $suc02 = Sucursal::where('codigo', 'SUC-02')->value('id');
        $this->getJson("/api/dashboard?sucursal_id={$suc02}")
            ->assertOk()->assertJsonPath('data.ventas.hoy.tickets', 0)->assertJsonCount(1, 'data.cajas');
    }

    public function test_venta_de_ayer_cuenta_en_ayer(): void
    {
        $id = $this->venderYCobrar();
        Venta::whereKey($id)->update(['emitida_en' => now()->subDay()]);

        Sanctum::actingAs($this->usuario('CATARAMA'));
        $this->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('data.ventas.hoy.tickets', 0)
            ->assertJsonPath('data.ventas.ayer.tickets', 1);
    }

    public function test_supervisor_ve_ventas_de_su_sucursal_sin_ganancia(): void
    {
        $this->venderYCobrar();

        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $this->getJson('/api/dashboard?sucursal_id=999')->assertUnprocessable(); // no existe

        $data = $this->getJson('/api/dashboard')->assertOk()->json('data');
        $this->assertSame($this->suc01->id, $data['sucursal_id']);
        $this->assertSame(153.0, (float) $data['ventas']['hoy']['total']);
        $this->assertArrayNotHasKey('ganancia', $data['ventas']);
        $this->assertCount(1, $data['cajas']);
        $this->assertArrayHasKey('produccion', $data);
        $this->assertArrayNotHasKey('mis_pedidos', $data);
    }

    public function test_cajero_ve_su_caja_y_pedidos_por_cobrar(): void
    {
        $this->venderYCobrar();
        Sanctum::actingAs($this->usuario('AVENDEDORA'));
        $this->postJson('/api/ventas', ['items' => [['producto_id' => $this->pan->id, 'cantidad' => 5]]])->assertCreated();

        Sanctum::actingAs($this->usuario('LPEREZ'));
        $data = $this->getJson('/api/dashboard')->assertOk()->json('data');

        $this->assertArrayNotHasKey('ventas', $data);
        $this->assertArrayNotHasKey('produccion', $data);
        $this->assertSame(1, $data['por_cobrar']['cantidad']);
        $this->assertSame(1.5, (float) $data['por_cobrar']['total']);
        $this->assertTrue($data['cajas'][0]['abierta']);

        // Stock bajo: solo lo vendible (torta 3 ≤ 3, pan 90 ≤ 100), sin insumos.
        $nombres = collect($data['stock_bajo']['productos'])->pluck('nombre');
        $this->assertContains('Torta Tres Leches', $nombres);
        $this->assertNotContains('Harina Pastelera Saco 50kg', $nombres);
    }

    public function test_vendedor_ve_sus_pedidos_y_produccion_sus_insumos(): void
    {
        $this->venderYCobrar();

        Sanctum::actingAs($this->usuario('AVENDEDORA'));
        $data = $this->getJson('/api/dashboard')->assertOk()->json('data');
        $this->assertSame(['fecha', 'sucursal_id', 'mis_pedidos', 'stock_bajo'], array_keys($data));
        $this->assertSame(1, $data['mis_pedidos']['pagada']['cantidad']);
        $this->assertSame(153.0, (float) $data['mis_pedidos']['pagada']['total']);

        Sanctum::actingAs($this->usuario('PSANCHEZ'));
        $data = $this->getJson('/api/dashboard')->assertOk()->json('data');
        $this->assertSame(['fecha', 'sucursal_id', 'produccion', 'stock_bajo'], array_keys($data));
        $nombres = collect($data['stock_bajo']['productos'])->pluck('nombre');
        $this->assertContains('Harina Pastelera Saco 50kg', $nombres);
        $this->assertNotContains('Torta Tres Leches', $nombres);
    }
}
