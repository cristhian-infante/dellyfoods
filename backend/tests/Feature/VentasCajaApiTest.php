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
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class VentasCajaApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private Sucursal $suc01;

    private Producto $torta;   // S/ 75.00, gravado

    private Producto $pan;     // S/ 0.30, gravado

    protected function setUp(): void
    {
        parent::setUp();

        $this->suc01 = Sucursal::where('codigo', 'SUC-01')->firstOrFail();
        $this->torta = Producto::where('sku', 'PROD-TOR-03')->firstOrFail();
        $this->pan = Producto::where('sku', 'PROD-PAN-01')->firstOrFail();

        $this->darStock($this->torta, 5);
        $this->darStock($this->pan, 100);
    }

    private function usuario(string $username): User
    {
        return User::where('username', $username)->firstOrFail();
    }

    private function darStock(Producto $producto, float $cantidad, ?Sucursal $sucursal = null): void
    {
        app(InventarioService::class)->registrarMovimiento(
            ($sucursal ?? $this->suc01)->id, $producto->id, $this->usuario('CATARAMA'),
            TipoMovimientoInventario::Entrada, MotivoMovimientoInventario::InventarioInicial, $cantidad,
        );
    }

    private function stock(Producto $producto): float
    {
        return (float) StockSucursal::where('sucursal_id', $this->suc01->id)
            ->where('producto_id', $producto->id)->value('cantidad');
    }

    /** Vendedor arma: 2 tortas (150.00) + 10 panes (3.00) = 153.00 */
    private function crearPedido(): int
    {
        Sanctum::actingAs($this->usuario('AVENDEDORA'));

        return $this->postJson('/api/ventas', ['items' => [
            ['producto_id' => $this->torta->id, 'cantidad' => 2],
            ['producto_id' => $this->pan->id, 'cantidad' => 10],
        ]])->assertCreated()->json('data.id');
    }

    private function abrirCaja(float $monto = 50): int
    {
        Sanctum::actingAs($this->usuario('LPEREZ'));

        return $this->postJson('/api/caja/abrir', ['turno' => 'manana', 'monto_inicial' => $monto])
            ->assertCreated()->json('data.id');
    }

    private function cobrarTicket(int $ventaId): TestResponse
    {
        Sanctum::actingAs($this->usuario('LPEREZ'));

        return $this->postJson("/api/ventas/{$ventaId}/cobrar", [
            'tipo_comprobante' => 'ticket',
            'pagos' => [
                ['metodo_pago' => 'efectivo', 'monto' => 100, 'monto_recibido' => 120],
                ['metodo_pago' => 'yape_plin', 'monto' => 53, 'codigo_operacion' => 'OP123'],
            ],
        ]);
    }

    public function test_caja_unica_por_sucursal_y_permisos(): void
    {
        $this->abrirCaja(100);

        $this->postJson('/api/caja/abrir', ['turno' => 'tarde', 'monto_inicial' => 0])
            ->assertUnprocessable()->assertJsonValidationErrors('caja');

        $this->getJson('/api/caja/actual')
            ->assertOk()
            ->assertJsonPath('data.resumen.efectivo.saldo', 100);

        // El supervisor no tiene caja.abrir.
        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $this->postJson('/api/caja/abrir', ['turno' => 'manana', 'monto_inicial' => 0])->assertForbidden();

        // La otra sucursal sí puede abrir la suya (el gerente indica cuál).
        Sanctum::actingAs($this->usuario('CATARAMA'));
        $otra = Sucursal::where('codigo', 'SUC-02')->value('id');
        $this->postJson('/api/caja/abrir', ['sucursal_id' => $otra, 'turno' => 'manana', 'monto_inicial' => 0])
            ->assertCreated();
    }

    public function test_pedido_calcula_igv_y_no_descuenta_stock(): void
    {
        $id = $this->crearPedido();

        $this->getJson("/api/ventas/{$id}")
            ->assertOk()
            ->assertJsonPath('data.estado', 'pendiente_cobro')
            ->assertJsonPath('data.total', 153)
            ->assertJsonPath('data.igv', 23.34)
            ->assertJsonPath('data.op_gravada', 129.66)
            ->assertJsonPath('data.comprobante', null);

        $this->assertSame(5.0, $this->stock($this->torta));
    }

    public function test_cobro_completo_ticket(): void
    {
        $id = $this->crearPedido();

        // Sin caja abierta no se cobra.
        $this->cobrarTicket($id)->assertUnprocessable()->assertJsonValidationErrors('caja');

        $this->abrirCaja(50);
        $this->cobrarTicket($id)
            ->assertOk()
            ->assertJsonPath('data.estado', 'pagada')
            ->assertJsonPath('data.comprobante', 'T001-00000001')
            ->assertJsonPath('data.cliente.nombre', 'CLIENTES VARIOS')
            ->assertJsonPath('data.pagos.0.vuelto', 20)
            ->assertJsonPath('data.pagos.1.codigo_operacion', 'OP123');

        $this->assertSame(3.0, $this->stock($this->torta));
        $this->assertSame(90.0, $this->stock($this->pan));

        $this->getJson('/api/caja/actual')
            ->assertJsonPath('data.resumen.efectivo.saldo', 150)   // 50 inicial + 100
            ->assertJsonPath('data.resumen.yape_plin.saldo', 53);

        // No se cobra dos veces.
        $this->cobrarTicket($id)->assertUnprocessable()->assertJsonValidationErrors('venta');

        // El siguiente ticket sigue el correlativo.
        $id2 = $this->crearPedido();
        $this->cobrarTicket($id2)->assertOk()->assertJsonPath('data.comprobante', 'T001-00000002');
    }

    public function test_pagos_deben_sumar_el_total(): void
    {
        $id = $this->crearPedido();
        $this->abrirCaja();

        $this->postJson("/api/ventas/{$id}/cobrar", [
            'tipo_comprobante' => 'ticket',
            'pagos' => [['metodo_pago' => 'efectivo', 'monto' => 100]],
        ])->assertUnprocessable()->assertJsonValidationErrors('pagos');

        $this->postJson("/api/ventas/{$id}/cobrar", [
            'tipo_comprobante' => 'ticket',
            'pagos' => [['metodo_pago' => 'efectivo', 'monto' => 153, 'monto_recibido' => 100]],
        ])->assertUnprocessable()->assertJsonValidationErrors('pagos.0.monto_recibido');
    }

    public function test_no_se_vende_sin_stock(): void
    {
        Sanctum::actingAs($this->usuario('AVENDEDORA'));
        $this->postJson('/api/ventas', ['items' => [['producto_id' => $this->torta->id, 'cantidad' => 6]]])
            ->assertUnprocessable()->assertJsonValidationErrors('items');

        // El stock baja entre el pedido y el cobro: el cobro se bloquea y no consume correlativo.
        $id = $this->crearPedido();
        app(InventarioService::class)->registrarMovimiento(
            $this->suc01->id, $this->torta->id, $this->usuario('CATARAMA'),
            TipoMovimientoInventario::Salida, MotivoMovimientoInventario::Merma, 4,
        );
        $this->abrirCaja();
        $this->cobrarTicket($id)->assertUnprocessable()->assertJsonValidationErrors('items');

        $this->assertSame(1.0, $this->stock($this->torta));
        $this->assertDatabaseHas('series_comprobante', ['serie' => 'T001', 'ultimo_numero' => 0]);
        $this->getJson("/api/ventas/{$id}")->assertJsonPath('data.estado', 'pendiente_cobro');
    }

    public function test_pedidos_por_cobrar_reservan_el_stock(): void
    {
        // Hay 5 tortas; un pedido de 2 deja 3 disponibles para otros pedidos.
        $id = $this->crearPedido();
        Sanctum::actingAs($this->usuario('AVENDEDORA'));
        $this->getJson("/api/productos?q={$this->torta->sku}")
            ->assertJsonPath('data.0.stock', 5)
            ->assertJsonPath('data.0.stock_reservado', 2)
            ->assertJsonPath('data.0.stock_disponible', 3);

        $this->postJson('/api/ventas', ['items' => [['producto_id' => $this->torta->id, 'cantidad' => 4]]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['items' => 'ya están en pedidos por cobrar']);
        $this->postJson('/api/ventas', ['items' => [['producto_id' => $this->torta->id, 'cantidad' => 3]]])
            ->assertCreated();

        // Cancelar un pedido libera lo reservado.
        $this->postJson('/api/ventas', ['items' => [['producto_id' => $this->torta->id, 'cantidad' => 1]]])
            ->assertUnprocessable();
        $this->postJson("/api/ventas/{$id}/anular", ['motivo' => 'Cliente se fue'])->assertOk();
        $this->postJson('/api/ventas', ['items' => [['producto_id' => $this->torta->id, 'cantidad' => 2]]])
            ->assertCreated();

        // Al cobrar el pedido de 3, el stock baja y deja de contarse como reservado.
        $this->abrirCaja(500);
        $pendiente = Venta::where('estado', 'pendiente_cobro')->orderBy('id')->value('id');
        Sanctum::actingAs($this->usuario('LPEREZ'));
        $this->postJson("/api/ventas/{$pendiente}/cobrar", [
            'tipo_comprobante' => 'ticket',
            'pagos' => [['metodo_pago' => 'efectivo', 'monto' => 225]],
        ])->assertOk();
        Sanctum::actingAs($this->usuario('AVENDEDORA'));
        $this->getJson("/api/productos?q={$this->torta->sku}")
            ->assertJsonPath('data.0.stock', 2)
            ->assertJsonPath('data.0.stock_reservado', 2)
            ->assertJsonPath('data.0.stock_disponible', 0);
    }

    public function test_insumo_no_se_vende(): void
    {
        $harina = Producto::where('sku', 'INS-HAR-50')->firstOrFail();
        $this->darStock($harina, 10);
        Sanctum::actingAs($this->usuario('AVENDEDORA'));

        $this->postJson('/api/ventas', ['items' => [['producto_id' => $harina->id, 'cantidad' => 1]]])
            ->assertUnprocessable()->assertJsonValidationErrors('items');
    }

    public function test_factura_requiere_ruc_y_direccion(): void
    {
        $id = $this->crearPedido();
        $this->abrirCaja();
        $pago = [['metodo_pago' => 'tarjeta', 'monto' => 153]];

        $this->postJson("/api/ventas/{$id}/cobrar", ['tipo_comprobante' => 'factura', 'pagos' => $pago])
            ->assertUnprocessable()->assertJsonValidationErrors('cliente_doc_numero');

        $this->postJson("/api/ventas/{$id}/cobrar", [
            'tipo_comprobante' => 'factura', 'pagos' => $pago,
            'cliente_doc_tipo' => 'ruc', 'cliente_doc_numero' => '123', 'cliente_nombre' => 'X',
        ])->assertUnprocessable()->assertJsonValidationErrors('cliente_doc_numero');

        $this->postJson("/api/ventas/{$id}/cobrar", [
            'tipo_comprobante' => 'factura', 'pagos' => $pago,
            'cliente_doc_tipo' => 'ruc', 'cliente_doc_numero' => '20123456789', 'cliente_nombre' => 'Bodega SAC',
        ])->assertUnprocessable()->assertJsonValidationErrors('cliente_direccion');

        $this->postJson("/api/ventas/{$id}/cobrar", [
            'tipo_comprobante' => 'factura', 'pagos' => $pago,
            'cliente_doc_tipo' => 'ruc', 'cliente_doc_numero' => '20123456789',
            'cliente_nombre' => 'Bodega SAC', 'cliente_direccion' => 'Av. Lima 123',
        ])->assertOk()
            ->assertJsonPath('data.comprobante', 'F001-00000001')
            ->assertJsonPath('data.cliente.nombre', 'BODEGA SAC');

        $this->assertDatabaseHas('clientes', ['numero_documento' => '20123456789', 'direccion' => 'Av. Lima 123']);
    }

    public function test_boleta_mayor_a_700_requiere_documento(): void
    {
        $this->darStock($this->torta, 10);
        Sanctum::actingAs($this->usuario('AVENDEDORA'));
        $id = $this->postJson('/api/ventas', ['items' => [['producto_id' => $this->torta->id, 'cantidad' => 10]]])
            ->assertCreated()->json('data.id'); // 750.00
        $this->abrirCaja();
        $pago = [['metodo_pago' => 'efectivo', 'monto' => 750]];

        $this->postJson("/api/ventas/{$id}/cobrar", ['tipo_comprobante' => 'boleta', 'pagos' => $pago])
            ->assertUnprocessable()->assertJsonValidationErrors('cliente_doc_numero');

        $this->postJson("/api/ventas/{$id}/cobrar", [
            'tipo_comprobante' => 'boleta', 'pagos' => $pago,
            'cliente_doc_tipo' => 'dni', 'cliente_doc_numero' => '12345678', 'cliente_nombre' => 'Juan Pérez',
        ])->assertOk()->assertJsonPath('data.comprobante', 'B001-00000001');
    }

    public function test_anular_venta_cobrada_devuelve_stock_y_dinero(): void
    {
        $id = $this->crearPedido();
        $this->abrirCaja(50);
        $this->cobrarTicket($id)->assertOk();

        // El vendedor no puede anular una venta ya cobrada.
        Sanctum::actingAs($this->usuario('AVENDEDORA'));
        $this->postJson("/api/ventas/{$id}/anular", ['motivo' => 'error'])->assertForbidden();

        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $this->postJson("/api/ventas/{$id}/anular", ['motivo' => 'Cliente devolvió'])
            ->assertOk()->assertJsonPath('data.estado', 'anulada');

        $this->assertSame(5.0, $this->stock($this->torta));
        $this->assertSame(100.0, $this->stock($this->pan));

        Sanctum::actingAs($this->usuario('LPEREZ'));
        $this->getJson('/api/caja/actual')
            ->assertJsonPath('data.resumen.efectivo.saldo', 50)
            ->assertJsonPath('data.resumen.yape_plin.saldo', 0);
    }

    public function test_vendedor_cancela_su_pedido_pendiente_pero_no_el_de_otra_sucursal(): void
    {
        $id = $this->crearPedido();

        Sanctum::actingAs($this->usuario('JLOPEZ')); // vendedor de SUC-02
        $this->postJson("/api/ventas/{$id}/anular", ['motivo' => 'x x x'])->assertForbidden();

        Sanctum::actingAs($this->usuario('AVENDEDORA'));
        $this->postJson("/api/ventas/{$id}/anular", ['motivo' => 'Se equivocó'])
            ->assertOk()->assertJsonPath('data.estado', 'anulada');
        $this->assertSame(5.0, $this->stock($this->torta));
    }

    public function test_cierre_con_arqueo_por_metodo(): void
    {
        $id = $this->crearPedido();
        $sesionId = $this->abrirCaja(50);
        $this->cobrarTicket($id)->assertOk();

        $this->postJson("/api/caja/{$sesionId}/cerrar", [
            'declarados' => ['efectivo' => 148, 'yape_plin' => 53, 'tarjeta' => 0, 'transferencia' => 0],
        ])->assertOk()
            ->assertJsonPath('data.estado', 'cerrada')
            ->assertJsonPath('data.efectivo_sistema', 150)
            ->assertJsonPath('data.diferencia_efectivo', -2);

        $this->assertDatabaseHas('arqueos_caja', ['sesion_caja_id' => $sesionId, 'metodo_pago' => 'yape_plin', 'diferencia' => 0]);
        $this->getJson('/api/caja/actual')->assertOk()->assertJsonPath('data', null);

        // Con la caja cerrada ya no se puede cobrar.
        $id2 = $this->crearPedido();
        $this->cobrarTicket($id2)->assertUnprocessable()->assertJsonValidationErrors('caja');
    }
}
