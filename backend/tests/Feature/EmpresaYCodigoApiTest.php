<?php

namespace Tests\Feature;

use App\Models\Producto;
use App\Models\Sucursal;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Datos del emisor (comprobante impreso) y búsqueda por código (escáner del POS). */
class EmpresaYCodigoApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private function usuario(string $username): User
    {
        return User::where('username', $username)->firstOrFail();
    }

    public function test_cualquier_usuario_lee_la_empresa_y_solo_el_gerente_la_edita(): void
    {
        Sanctum::actingAs($this->usuario('LPEREZ'));
        $this->getJson('/api/empresa')->assertOk()->assertJsonPath('data.ruc', '20000000000');
        $this->putJson('/api/empresa', ['ruc' => '20123456789', 'razon_social' => 'X'])->assertForbidden();

        Sanctum::actingAs($this->usuario('CATARAMA'));
        $this->putJson('/api/empresa', ['ruc' => '123', 'razon_social' => ''])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['ruc', 'razon_social']);

        $this->putJson('/api/empresa', [
            'ruc' => '20123456789',
            'razon_social' => 'Delly Foods S.A.C.',
            'direccion_fiscal' => ' Av. Principal 123 ',
        ])->assertOk()
            ->assertJsonPath('data.razon_social', 'DELLY FOODS S.A.C.')
            ->assertJsonPath('data.direccion_fiscal', 'Av. Principal 123');
    }

    public function test_solo_el_gerente_edita_los_datos_de_una_sucursal(): void
    {
        [$principal, $secundaria] = Sucursal::orderBy('codigo')->get()->all();

        Sanctum::actingAs($this->usuario('LPEREZ'));
        $this->putJson("/api/sucursales/{$principal->id}", ['nombre' => 'X'])->assertForbidden();

        Sanctum::actingAs($this->usuario('CATARAMA'));
        $this->putJson("/api/sucursales/{$principal->id}", ['nombre' => $secundaria->nombre])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['nombre']);

        $this->putJson("/api/sucursales/{$principal->id}", [
            'nombre' => ' Delly Centro ',
            'direccion' => 'Jr. Lima 456',
            'telefono' => '',
            'codigo' => 'OTRO', // no editable: se ignora
        ])->assertOk()
            ->assertJsonPath('data.nombre', 'Delly Centro')
            ->assertJsonPath('data.direccion', 'Jr. Lima 456')
            ->assertJsonPath('data.telefono', null)
            ->assertJsonPath('data.codigo', $principal->codigo);
    }

    public function test_busca_producto_por_codigo_de_barras_o_sku(): void
    {
        $producto = Producto::where('sku', 'PROD-TOR-03')->firstOrFail();
        $producto->update(['codigo_barras' => '7751234567890']);
        Sanctum::actingAs($this->usuario('AVENDEDORA'));

        $this->getJson('/api/productos/codigo/7751234567890')
            ->assertOk()
            ->assertJsonPath('data.id', $producto->id)
            ->assertJsonPath('data.stock', 0);

        // El SKU se compara sin importar mayúsculas.
        $this->getJson('/api/productos/codigo/prod-tor-03')->assertOk()->assertJsonPath('data.id', $producto->id);

        // Una coincidencia parcial no cuenta.
        $this->getJson('/api/productos/codigo/775123')->assertNotFound();
    }

    public function test_producto_inactivo_no_se_encuentra_por_codigo(): void
    {
        $producto = Producto::where('sku', 'PROD-TOR-03')->firstOrFail();
        $producto->update(['codigo_barras' => '7750000000001', 'activo' => false]);
        Sanctum::actingAs($this->usuario('AVENDEDORA'));

        $this->getJson('/api/productos/codigo/7750000000001')->assertNotFound();
    }
}
