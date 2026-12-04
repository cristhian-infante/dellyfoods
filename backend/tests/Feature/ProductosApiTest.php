<?php

namespace Tests\Feature;

use App\Models\Categoria;
use App\Models\Producto;
use App\Models\Sucursal;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductosApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private function usuario(string $username): User
    {
        return User::where('username', $username)->firstOrFail();
    }

    private function datosProducto(array $extra = []): array
    {
        return array_merge([
            'sku' => 'tst-001',
            'nombre' => 'Producto de prueba',
            'categoria_id' => Categoria::where('activo', true)->value('id'),
            'tipo' => 'producto_terminado',
            'unidad' => 'und',
            'afectacion_igv' => 'gravado',
            'precio_venta' => 5.5,
            'precio_costo' => 3,
            'stock_minimo' => 2,
        ], $extra);
    }

    public function test_requiere_autenticacion(): void
    {
        $this->getJson('/api/productos')->assertUnauthorized();
    }

    public function test_gerente_lista_productos_con_stock(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));

        $this->getJson('/api/productos')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'sku', 'nombre', 'categoria', 'stock', 'bajo_stock', 'activo']],
                'meta' => ['current_page', 'total'],
            ]);
    }

    public function test_busqueda_por_nombre(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));
        $producto = Producto::first();

        $this->getJson('/api/productos?q='.urlencode(mb_substr($producto->nombre, 0, 5)))
            ->assertOk()
            ->assertJsonFragment(['id' => $producto->id]);
    }

    public function test_filtro_vendible_excluye_insumos(): void
    {
        Sanctum::actingAs($this->usuario('AVENDEDORA'));

        $tipos = collect($this->getJson('/api/productos?vendible=1&per_page=100')->assertOk()->json('data'))
            ->pluck('tipo')->unique();

        $this->assertNotEmpty($tipos);
        $this->assertNotContains('insumo', $tipos);
    }

    public function test_gerente_crea_producto_y_normaliza_sku(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));

        $this->postJson('/api/productos', $this->datosProducto(['codigo_barras' => '']))
            ->assertCreated()
            ->assertJsonPath('data.sku', 'TST-001')
            ->assertJsonPath('data.codigo_barras', null)
            ->assertJsonPath('data.activo', true);
    }

    public function test_contenido_por_unidad_y_filtro_por_ids(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));

        // Ambos o ninguno, y en una unidad distinta a la del producto.
        $this->postJson('/api/productos', $this->datosProducto(['unidad' => 'saco', 'contenido_cantidad' => 50]))
            ->assertUnprocessable()->assertJsonValidationErrors('contenido_unidad');
        $this->postJson('/api/productos', $this->datosProducto(['unidad' => 'kg', 'contenido_cantidad' => 5, 'contenido_unidad' => 'kg']))
            ->assertUnprocessable()->assertJsonValidationErrors('contenido_unidad');

        $id = $this->postJson('/api/productos', $this->datosProducto([
            'tipo' => 'insumo', 'unidad' => 'saco', 'contenido_cantidad' => 50, 'contenido_unidad' => 'kg',
        ]))
            ->assertCreated()
            ->assertJsonPath('data.contenido_cantidad', 50)
            ->assertJsonPath('data.contenido_unidad', 'kg')
            ->json('data.id');

        // Vacío = sin contenido.
        $this->putJson("/api/productos/{$id}", $this->datosProducto([
            'tipo' => 'insumo', 'unidad' => 'saco', 'contenido_cantidad' => '', 'contenido_unidad' => '',
        ]))->assertOk()->assertJsonPath('data.contenido_cantidad', null);

        $this->getJson("/api/productos?ids[]={$id}")->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_sku_duplicado_falla_con_mensaje_en_espanol(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));
        $sku = Producto::value('sku');

        $this->postJson('/api/productos', $this->datosProducto(['sku' => $sku]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('sku');
    }

    public function test_vendedor_no_puede_crear_productos(): void
    {
        Sanctum::actingAs($this->usuario('AVENDEDORA'));

        $this->postJson('/api/productos', $this->datosProducto())->assertForbidden();
    }

    public function test_vendedor_puede_consultar_productos(): void
    {
        Sanctum::actingAs($this->usuario('AVENDEDORA'));

        $this->getJson('/api/productos')->assertOk();
    }

    public function test_actualizar_y_desactivar_producto(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));
        $producto = Producto::first();

        $this->putJson("/api/productos/{$producto->id}", $this->datosProducto(['sku' => $producto->sku, 'nombre' => 'Nuevo nombre']))
            ->assertOk()
            ->assertJsonPath('data.nombre', 'Nuevo nombre');

        $this->patchJson("/api/productos/{$producto->id}/estado", ['activo' => false])
            ->assertOk()
            ->assertJsonPath('data.activo', false);

        $this->getJson('/api/productos')->assertJsonMissing(['id' => $producto->id]);
        $this->getJson('/api/productos?estado=inactivos')->assertJsonFragment(['id' => $producto->id]);
    }

    public function test_ajuste_de_stock_actualiza_saldo_y_kardex(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));
        $producto = Producto::first();
        $sucursal = Sucursal::first();

        $this->postJson("/api/productos/{$producto->id}/ajustes", [
            'sucursal_id' => $sucursal->id,
            'tipo' => 'entrada',
            'motivo' => 'inventario_inicial',
            'cantidad' => 10,
        ])->assertCreated()->assertJsonPath('data.saldo_posterior', 10);

        $this->postJson("/api/productos/{$producto->id}/ajustes", [
            'sucursal_id' => $sucursal->id,
            'tipo' => 'salida',
            'motivo' => 'merma',
            'cantidad' => 3,
        ])->assertCreated()->assertJsonPath('data.saldo_posterior', 7);

        $this->getJson("/api/productos/{$producto->id}")
            ->assertOk()
            ->assertJsonPath('data.stock', 7);

        $this->getJson("/api/productos/{$producto->id}/movimientos")
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.motivo', 'merma');
    }

    public function test_bajo_stock_cuando_el_stock_llega_al_minimo(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));
        [$principal, $secundaria] = Sucursal::orderBy('codigo')->get()->all();
        $producto = Producto::first();
        $producto->update(['stock_minimo' => 10]);
        $sinMinimo = Producto::whereKeyNot($producto->id)->first();
        $sinMinimo->update(['stock_minimo' => 0]);

        $ajustar = fn (float $cantidad, ?Sucursal $sucursal = null) => $this->postJson("/api/productos/{$producto->id}/ajustes", [
            'sucursal_id' => ($sucursal ?? $principal)->id,
            'tipo' => 'entrada',
            'motivo' => 'inventario_inicial',
            'cantidad' => $cantidad,
        ])->assertCreated();

        $ajustar(11, $secundaria); // la secundaria está por encima del mínimo
        $ajustar(9);
        $this->getJson("/api/productos/{$producto->id}")->assertJsonPath('data.bajo_stock', true);
        $idsBajoStock = fn () => collect($this->getJson('/api/productos?bajo_stock=1')->json('data'))->pluck('id');
        $this->assertContains($producto->id, $idsBajoStock());

        $ajustar(1); // stock 10 = mínimo 10: sigue siendo alerta (llegó al mínimo)
        $this->getJson("/api/productos/{$producto->id}")->assertJsonPath('data.bajo_stock', true);
        $this->assertContains($producto->id, $idsBajoStock());

        $ajustar(1); // stock 11 > mínimo 10: ya no es alerta
        $this->getJson("/api/productos/{$producto->id}")->assertJsonPath('data.bajo_stock', false);
        $this->assertNotContains($producto->id, $idsBajoStock());
        $this->assertNotContains($sinMinimo->id, $idsBajoStock()); // stock 0 con mínimo 0 tampoco
    }

    public function test_vista_de_todas_las_sucursales_alerta_si_una_sucursal_esta_bajo_el_minimo(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));
        [$principal, $secundaria] = Sucursal::orderBy('codigo')->get()->all();
        $producto = Producto::first();
        $producto->update(['stock_minimo' => 10]);

        $ajustar = fn (Sucursal $s, float $cantidad) => $this->postJson("/api/productos/{$producto->id}/ajustes", [
            'sucursal_id' => $s->id,
            'tipo' => 'entrada',
            'motivo' => 'inventario_inicial',
            'cantidad' => $cantidad,
        ])->assertCreated();
        $idsBajoStock = fn (string $query = '') => collect(
            $this->getJson('/api/productos?bajo_stock=1'.$query)->json('data')
        )->pluck('id');

        // Principal 30 (ok), Secundaria 0 (falta): el total 30 supera el mínimo, pero igual es alerta.
        $ajustar($principal, 30);
        $fila = collect($this->getJson('/api/productos')->json('data'))->firstWhere('id', $producto->id);
        $this->assertSame(30, (int) $fila['stock']);
        $this->assertTrue($fila['bajo_stock']);
        $this->assertSame([$secundaria->nombre], $fila['sucursales_bajo_stock']);
        $this->assertContains($producto->id, $idsBajoStock());
        $this->assertContains($producto->id, $idsBajoStock("&sucursal_id={$secundaria->id}"));
        $this->assertNotContains($producto->id, $idsBajoStock("&sucursal_id={$principal->id}"));
        $this->getJson("/api/productos/{$producto->id}")->assertJsonPath('data.bajo_stock', true);

        // Secundaria justo en el mínimo: todavía alerta.
        $ajustar($secundaria, 10);
        $this->assertContains($producto->id, $idsBajoStock());

        // Secundaria supera el mínimo: ya no hay alerta en ninguna vista.
        $ajustar($secundaria, 1);
        $this->assertNotContains($producto->id, $idsBajoStock());
        $this->getJson("/api/productos/{$producto->id}")
            ->assertJsonPath('data.bajo_stock', false)
            ->assertJsonPath('data.sucursales_bajo_stock', []);
    }

    public function test_no_permite_stock_negativo(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));
        $producto = Producto::first();

        $this->postJson("/api/productos/{$producto->id}/ajustes", [
            'sucursal_id' => Sucursal::value('id'),
            'tipo' => 'salida',
            'motivo' => 'merma',
            'cantidad' => 5,
        ])->assertUnprocessable()->assertJsonValidationErrors('cantidad');
    }

    public function test_motivo_incoherente_y_ajuste_manual_sin_observacion(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));
        $producto = Producto::first();

        $this->postJson("/api/productos/{$producto->id}/ajustes", [
            'sucursal_id' => Sucursal::value('id'),
            'tipo' => 'entrada',
            'motivo' => 'merma',
            'cantidad' => 1,
        ])->assertUnprocessable()->assertJsonValidationErrors('motivo');

        $this->postJson("/api/productos/{$producto->id}/ajustes", [
            'sucursal_id' => Sucursal::value('id'),
            'tipo' => 'entrada',
            'motivo' => 'ajuste_manual',
            'cantidad' => 1,
        ])->assertUnprocessable()->assertJsonValidationErrors('observaciones');
    }

    public function test_usuario_con_sucursal_ajusta_solo_la_suya(): void
    {
        $supervisor = $this->usuario('MGONZALEZ');
        Sanctum::actingAs($supervisor);
        $producto = Producto::first();
        $otra = Sucursal::whereKeyNot($supervisor->sucursal_id)->value('id');

        $this->postJson("/api/productos/{$producto->id}/ajustes", [
            'sucursal_id' => $otra, // se ignora: usa la sucursal asignada
            'tipo' => 'entrada',
            'motivo' => 'inventario_inicial',
            'cantidad' => 4,
        ])->assertCreated()->assertJsonPath('data.sucursal.id', $supervisor->sucursal_id);

        $this->getJson('/api/sucursales')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_vendedor_no_puede_ajustar_stock(): void
    {
        Sanctum::actingAs($this->usuario('AVENDEDORA'));
        $producto = Producto::first();

        $this->postJson("/api/productos/{$producto->id}/ajustes", [
            'tipo' => 'entrada',
            'motivo' => 'inventario_inicial',
            'cantidad' => 1,
        ])->assertForbidden();
    }

    public function test_crear_categoria(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));

        $this->postJson('/api/categorias', ['nombre' => '  Lácteos '])
            ->assertCreated()
            ->assertJsonPath('data.nombre', 'Lácteos');

        $this->postJson('/api/categorias', ['nombre' => 'Lácteos'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('nombre');

        $this->getJson('/api/categorias')->assertOk()->assertJsonFragment(['nombre' => 'Lácteos']);
    }

    public function test_eliminar_categoria_solo_si_no_tiene_productos(): void
    {
        $conProductos = Categoria::has('productos')->firstOrFail();
        $vacia = Categoria::create(['nombre' => 'Temporal', 'activo' => true]);

        Sanctum::actingAs($this->usuario('LPEREZ'));
        $this->deleteJson("/api/categorias/{$vacia->id}")->assertForbidden();

        Sanctum::actingAs($this->usuario('CATARAMA'));
        $this->deleteJson("/api/categorias/{$conProductos->id}")
            ->assertConflict()
            ->assertJsonPath('message', fn (string $m) => str_contains($m, 'Desactívala'));
        $this->assertDatabaseHas('categorias', ['id' => $conProductos->id]);

        // Con productos se desactiva: deja de salir en la lista normal pero sí con ?todas=1.
        $this->putJson("/api/categorias/{$conProductos->id}", ['nombre' => $conProductos->nombre, 'activo' => false])
            ->assertOk()
            ->assertJsonPath('data.activo', false);
        $this->assertNotContains($conProductos->id, collect($this->getJson('/api/categorias')->json('data'))->pluck('id'));
        $this->assertContains($conProductos->id, collect($this->getJson('/api/categorias?todas=1')->json('data'))->pluck('id'));

        // Un producto puede conservar su categoría inactiva al editarse, pero no se asigna a otros.
        $producto = $conProductos->productos()->firstOrFail();
        $datos = $this->getJson("/api/productos/{$producto->id}")->json('data');
        $payload = collect($datos)->only(['categoria_id', 'sku', 'codigo_barras', 'nombre', 'descripcion', 'tipo', 'unidad', 'afectacion_igv', 'precio_venta', 'precio_costo', 'stock_minimo'])->all();
        $this->putJson("/api/productos/{$producto->id}", ['nombre' => 'Renombrado'] + $payload)->assertOk();
        $otro = Producto::where('categoria_id', '!=', $conProductos->id)->firstOrFail();
        $datosOtro = collect($this->getJson("/api/productos/{$otro->id}")->json('data'))->only(array_keys($payload))->all();
        $this->putJson("/api/productos/{$otro->id}", ['categoria_id' => $conProductos->id] + $datosOtro)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('categoria_id');

        $this->deleteJson("/api/categorias/{$vacia->id}")->assertNoContent();
        $this->assertDatabaseMissing('categorias', ['id' => $vacia->id]);
    }
}
