<?php

namespace Tests\Feature;

use App\Enums\MotivoMovimientoInventario;
use App\Enums\TipoMovimientoInventario;
use App\Models\MovimientoInventario;
use App\Models\Produccion;
use App\Models\Producto;
use App\Models\Receta;
use App\Models\StockSucursal;
use App\Models\Sucursal;
use App\Models\User;
use App\Services\InventarioService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProduccionApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private Sucursal $suc01;

    private Producto $harina;   // insumo, saco, costo 120

    private Producto $leche;    // insumo, caja, costo 85

    private Producto $pan;      // receta: 1 saco → 1500 und

    private Producto $torta;    // receta: 0.02 saco + 0.25 caja → 1 und

    protected function setUp(): void
    {
        parent::setUp();

        $this->suc01 = Sucursal::where('codigo', 'SUC-01')->firstOrFail();
        $this->harina = Producto::where('sku', 'INS-HAR-50')->firstOrFail();
        $this->leche = Producto::where('sku', 'INS-LEC-01')->firstOrFail();
        $this->pan = Producto::where('sku', 'PROD-PAN-01')->firstOrFail();
        $this->torta = Producto::where('sku', 'PROD-TOR-03')->firstOrFail();

        // Stock inicial de insumos en SUC-01.
        $this->ingresar($this->harina, 3);
        $this->ingresar($this->leche, 2);
    }

    private function usuario(string $username): User
    {
        return User::where('username', $username)->firstOrFail();
    }

    private function ingresar(Producto $producto, float $cantidad): void
    {
        app(InventarioService::class)->registrarMovimiento(
            $this->suc01->id, $producto->id, $this->usuario('CATARAMA'),
            TipoMovimientoInventario::Entrada, MotivoMovimientoInventario::InventarioInicial, $cantidad,
        );
    }

    private function stock(Producto $producto): float
    {
        return (float) StockSucursal::where('producto_id', $producto->id)
            ->where('sucursal_id', $this->suc01->id)
            ->value('cantidad');
    }

    private function receta(Producto $producto): Receta
    {
        return Receta::where('producto_id', $producto->id)->firstOrFail();
    }

    /** @param array<string, mixed> $cambios */
    private function datosPan(float $cantidad = 1500, float $harinaReal = 1, array $cambios = []): array
    {
        return $cambios + [
            'turno' => 'manana',
            'fecha_produccion' => now()->toDateString(),
            'items' => [[
                'producto_id' => $this->pan->id,
                'receta_id' => $this->receta($this->pan)->id,
                'cantidad_producida' => $cantidad,
                'consumos' => [['insumo_producto_id' => $this->harina->id, 'cantidad_real' => $harinaReal]],
            ]],
        ];
    }

    public function test_permisos_de_produccion(): void
    {
        Sanctum::actingAs($this->usuario('PSANCHEZ')); // rol producción
        $this->getJson('/api/recetas')->assertOk()->assertJsonCount(2, 'data');
        $this->getJson('/api/producciones')->assertOk();

        foreach (['LPEREZ', 'AVENDEDORA'] as $username) { // cajero, vendedor
            Sanctum::actingAs($this->usuario($username));
            $this->getJson('/api/recetas')->assertForbidden();
            $this->postJson('/api/producciones', $this->datosPan())->assertForbidden();
        }
    }

    public function test_crear_y_editar_recetas(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ'));

        // Un insumo no se produce, y un producto no puede ser su propio insumo.
        $this->postJson('/api/recetas', [
            'producto_id' => $this->harina->id, 'nombre' => 'X', 'cantidad_rendimiento' => 1,
            'insumos' => [['insumo_producto_id' => $this->leche->id, 'cantidad' => 1]],
        ])->assertUnprocessable()->assertJsonValidationErrors('producto_id');
        $this->postJson('/api/recetas', [
            'producto_id' => $this->pan->id, 'nombre' => 'X', 'cantidad_rendimiento' => 1,
            'insumos' => [['insumo_producto_id' => $this->pan->id, 'cantidad' => 1]],
        ])->assertUnprocessable()->assertJsonValidationErrors('insumos.0.insumo_producto_id');

        $id = $this->postJson('/api/recetas', [
            'producto_id' => $this->torta->id,
            'nombre' => 'Torta grande',
            'cantidad_rendimiento' => 2,
            'insumos' => [
                ['insumo_producto_id' => $this->harina->id, 'cantidad' => 0.05],
                ['insumo_producto_id' => $this->leche->id, 'cantidad' => 0.5],
            ],
        ])->assertCreated()
            // (0.05 × 120 + 0.5 × 85) / 2 = 24.25
            ->assertJsonPath('data.costo_unitario_estimado', 24.25)
            ->assertJsonCount(2, 'data.insumos')
            ->json('data.id');

        $this->putJson("/api/recetas/{$id}", [
            'producto_id' => $this->torta->id,
            'nombre' => 'Torta grande v2',
            'cantidad_rendimiento' => 1,
            'insumos' => [['insumo_producto_id' => $this->leche->id, 'cantidad' => 0.3]],
        ])->assertOk()->assertJsonPath('data.nombre', 'Torta grande v2')->assertJsonCount(1, 'data.insumos');

        $this->patchJson("/api/recetas/{$id}/estado", ['activo' => false])->assertOk()->assertJsonPath('data.activo', false);
        $this->getJson('/api/recetas?estado=inactivos')->assertJsonCount(1, 'data');
    }

    public function test_borrador_y_completar_mueve_stock_y_actualiza_costo(): void
    {
        Sanctum::actingAs($this->usuario('PSANCHEZ'));

        $id = $this->postJson('/api/producciones', $this->datosPan(1000, 0.7))
            ->assertCreated()
            ->assertJsonPath('data.estado', 'borrador')
            ->assertJsonPath('data.sucursal.id', $this->suc01->id)
            // Teórico según receta: 1 saco × 1000 / 1500
            ->assertJsonPath('data.detalles.0.consumos.0.cantidad_teorica', 0.6667)
            ->json('data.id');

        // El borrador no mueve stock y se puede editar.
        $this->assertSame(3.0, $this->stock($this->harina));
        $this->assertSame(0.0, $this->stock($this->pan));
        $this->putJson("/api/producciones/{$id}", $this->datosPan(1500, 1, ['turno' => 'tarde']))
            ->assertOk()->assertJsonPath('data.turno', 'tarde');

        // Al completar: real 1.1 sacos para 1500 panes.
        $this->postJson("/api/producciones/{$id}/completar", $this->datosPan(1500, 1.1))
            ->assertOk()
            ->assertJsonPath('data.estado', 'completada')
            ->assertJsonPath('data.completada_por', 'Pedro Sanchez Gomez')
            ->assertJsonPath('data.detalles.0.consumos.0.cantidad_teorica', 1)
            ->assertJsonPath('data.detalles.0.consumos.0.cantidad_real', 1.1)
            // 1.1 × 120 / 1500 = 0.088
            ->assertJsonPath('data.detalles.0.costo_unitario', 0.088);

        $this->assertEqualsWithDelta(1.9, $this->stock($this->harina), 0.0001);
        $this->assertSame(1500.0, $this->stock($this->pan));
        $this->assertEqualsWithDelta(0.088, (float) $this->pan->fresh()->precio_costo, 0.00001);
        $this->assertSame(1, MovimientoInventario::where('motivo', 'produccion_consumo')->count());
        $this->assertSame(1, MovimientoInventario::where('motivo', 'produccion_ingreso')->count());

        // Completada: ya no se edita ni se vuelve a completar.
        $this->putJson("/api/producciones/{$id}", $this->datosPan())->assertUnprocessable()->assertJsonValidationErrors('produccion');
        $this->postJson("/api/producciones/{$id}/completar", $this->datosPan())->assertUnprocessable();
    }

    public function test_no_completa_si_faltan_insumos(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $receta = $this->receta($this->torta);
        $datos = [
            'turno' => 'manana',
            'items' => [[
                'producto_id' => $this->torta->id,
                'receta_id' => $receta->id,
                'cantidad_producida' => 10,
                'consumos' => [
                    ['insumo_producto_id' => $this->harina->id, 'cantidad_real' => 0.2],
                    ['insumo_producto_id' => $this->leche->id, 'cantidad_real' => 2.5], // hay 2
                ],
            ]],
        ];

        $id = $this->postJson('/api/producciones', $datos)->assertCreated()->json('data.id');
        $mensaje = $this->postJson("/api/producciones/{$id}/completar", $datos)
            ->assertUnprocessable()
            ->json('errors.produccion.0');

        $this->assertStringContainsString('Leche Evaporada Caja (hay 2, se necesita 2.5)', $mensaje);
        $this->assertSame(3.0, $this->stock($this->harina));
        $this->assertSame('borrador', Produccion::find($id)->estado->value);

        // Fecha futura: no se completa.
        $this->postJson("/api/producciones/{$id}/completar", ['fecha_produccion' => now()->addDay()->toDateString()] + $datos)
            ->assertUnprocessable()->assertJsonValidationErrors('fecha_produccion');
    }

    public function test_produccion_sin_receta_ni_insumos_solo_suma_stock(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $datos = [
            'turno' => 'tarde',
            'items' => [['producto_id' => $this->torta->id, 'cantidad_producida' => 4, 'consumos' => []]],
        ];

        $id = $this->postJson('/api/producciones', $datos)->assertCreated()->json('data.id');
        $this->postJson("/api/producciones/{$id}/completar", $datos)
            ->assertOk()
            ->assertJsonPath('data.detalles.0.costo_unitario', null);

        $this->assertSame(4.0, $this->stock($this->torta));
        $this->assertEqualsWithDelta(42, (float) $this->torta->fresh()->precio_costo, 0.0001); // sin cambio
    }

    public function test_anular_revierte_stock_o_lo_impide_si_ya_se_vendio(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ'));

        // Borrador: se anula sin mover nada.
        $borrador = $this->postJson('/api/producciones', $this->datosPan())->json('data.id');
        $this->postJson("/api/producciones/{$borrador}/anular", ['motivo' => 'No se hizo'])
            ->assertOk()->assertJsonPath('data.estado', 'anulada');
        $this->postJson("/api/producciones/{$borrador}/completar", $this->datosPan())->assertUnprocessable();

        // Completada y anulada: vuelve el insumo y sale el pan.
        $id = $this->postJson('/api/producciones', $this->datosPan())->json('data.id');
        $this->postJson("/api/producciones/{$id}/completar", $this->datosPan())->assertOk();
        $this->assertSame(2.0, $this->stock($this->harina));
        $this->postJson("/api/producciones/{$id}/anular", ['motivo' => 'Error de registro'])->assertOk();
        $this->assertSame(3.0, $this->stock($this->harina));
        $this->assertSame(0.0, $this->stock($this->pan));

        // Si ya se vendió parte, no se puede anular.
        $otra = $this->postJson('/api/producciones', $this->datosPan())->json('data.id');
        $this->postJson("/api/producciones/{$otra}/completar", $this->datosPan())->assertOk();
        app(InventarioService::class)->registrarMovimiento(
            $this->suc01->id, $this->pan->id, $this->usuario('LPEREZ'),
            TipoMovimientoInventario::Salida, MotivoMovimientoInventario::Venta, 10,
        );
        $this->postJson("/api/producciones/{$otra}/anular", ['motivo' => 'Prueba'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('produccion');
        $this->assertSame(1490.0, $this->stock($this->pan));
    }

    public function test_sucursales(): void
    {
        // El gerente debe indicar la sucursal.
        Sanctum::actingAs($this->usuario('CATARAMA'));
        $this->postJson('/api/producciones', $this->datosPan())->assertUnprocessable()->assertJsonValidationErrors('sucursal_id');
        $id = $this->postJson('/api/producciones', $this->datosPan(cambios: ['sucursal_id' => $this->suc01->id]))
            ->assertCreated()->json('data.id');

        // Supervisora de otra sucursal: no la ve ni la toca.
        Sanctum::actingAs($this->usuario('LMARTINEZ'));
        $this->getJson("/api/producciones/{$id}")->assertForbidden();
        $this->postJson("/api/producciones/{$id}/completar", $this->datosPan())->assertForbidden();
        $this->getJson('/api/producciones')->assertOk()->assertJsonCount(0, 'data');
    }
}
