<?php

namespace Tests\Feature;

use App\Enums\MotivoMovimientoInventario;
use App\Enums\TipoMovimientoInventario;
use App\Models\Producto;
use App\Models\Sucursal;
use App\Models\User;
use App\Models\Venta;
use App\Services\InventarioService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use PhpOffice\PhpSpreadsheet\IOFactory;
use Tests\TestCase;

class ReportesApiTest extends TestCase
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
        $this->torta = Producto::where('sku', 'PROD-TOR-03')->firstOrFail(); // S/ 75
        $this->pan = Producto::where('sku', 'PROD-PAN-01')->firstOrFail();   // S/ 0.30

        foreach ([[$this->torta, 10], [$this->pan, 200]] as [$producto, $cantidad]) {
            app(InventarioService::class)->registrarMovimiento(
                $this->suc01->id, $producto->id, $this->usuario('CATARAMA'),
                TipoMovimientoInventario::Entrada, MotivoMovimientoInventario::InventarioInicial, $cantidad,
            );
        }

        Sanctum::actingAs($this->usuario('LPEREZ'));
        $this->postJson('/api/caja/abrir', ['turno' => 'manana', 'monto_inicial' => 50])->assertCreated();
    }

    private function usuario(string $username): User
    {
        return User::where('username', $username)->firstOrFail();
    }

    /** @param  list<array{producto_id: int, cantidad: float}>  $items */
    private function vender(array $items, float $monto, string $metodo = 'efectivo'): int
    {
        Sanctum::actingAs($this->usuario('AVENDEDORA'));
        $id = $this->postJson('/api/ventas', ['items' => $items])->assertCreated()->json('data.id');

        Sanctum::actingAs($this->usuario('LPEREZ'));
        $pago = ['metodo_pago' => $metodo, 'monto' => $monto] + ($metodo === 'efectivo' ? ['monto_recibido' => $monto] : ['codigo_operacion' => 'OP1']);
        $this->postJson("/api/ventas/{$id}/cobrar", ['tipo_comprobante' => 'ticket', 'pagos' => [$pago]])->assertOk();

        return $id;
    }

    private function periodo(): string
    {
        return 'desde='.today()->subDays(6)->toDateString().'&hasta='.today()->toDateString();
    }

    public function test_solo_gerente_y_supervisor(): void
    {
        foreach (['LPEREZ', 'AVENDEDORA', 'PSANCHEZ'] as $username) {
            Sanctum::actingAs($this->usuario($username));
            $this->getJson('/api/reportes/ventas?'.$this->periodo())->assertForbidden();
        }

        Sanctum::actingAs($this->usuario('MGONZALEZ'));
        $this->getJson('/api/reportes/ventas?'.$this->periodo())->assertOk();
    }

    public function test_totales_agrupaciones_y_anuladas(): void
    {
        $this->vender([['producto_id' => $this->torta->id, 'cantidad' => 2]], 150);                 // 150 efectivo
        $this->vender([['producto_id' => $this->pan->id, 'cantidad' => 10]], 3, 'yape_plin');      // 3 Yape
        $anulada = $this->vender([['producto_id' => $this->torta->id, 'cantidad' => 1]], 75);
        $vieja = $this->vender([['producto_id' => $this->pan->id, 'cantidad' => 20]], 6);
        Venta::whereKey($vieja)->update(['emitida_en' => today()->subDays(3)->setTime(10, 0)]);
        $fuera = $this->vender([['producto_id' => $this->pan->id, 'cantidad' => 1]], 0.3);
        Venta::whereKey($fuera)->update(['emitida_en' => today()->subDays(30)]);

        Sanctum::actingAs($this->usuario('CATARAMA'));
        $this->postJson("/api/ventas/{$anulada}/anular", ['motivo' => 'Error de prueba'])->assertOk();

        $data = $this->getJson('/api/reportes/ventas?'.$this->periodo())->assertOk()->json('data');

        $this->assertSame(159.0, (float) $data['resumen']['total']);   // 150 + 3 + 6 (sin la anulada ni la de hace 30 días)
        $this->assertSame(3, $data['resumen']['tickets']);
        $this->assertSame(1, $data['resumen']['anuladas']['cantidad']);
        $this->assertSame(75.0, (float) $data['resumen']['anuladas']['total']);

        $this->assertSame('dia', $data['agrupacion']);
        $this->assertCount(7, $data['por_periodo']);
        $dias = collect($data['por_periodo'])->pluck('total', 'periodo');
        $this->assertSame(153.0, (float) $dias[today()->toDateString()]);
        $this->assertSame(6.0, (float) $dias[today()->subDays(3)->toDateString()]);

        $this->assertSame('Torta Tres Leches', $data['por_producto'][0]['nombre']);
        $this->assertSame(2.0, (float) $data['por_producto'][0]['cantidad']);
        $this->assertSame(30.0, (float) collect($data['por_producto'])->firstWhere('nombre', 'Pan Francés')['cantidad']);

        $metodos = collect($data['por_metodo'])->pluck('total', 'metodo_pago');
        $this->assertSame(156.0, (float) $metodos['efectivo']);
        $this->assertSame(3.0, (float) $metodos['yape_plin']);
        $this->assertSame(159.0, (float) $data['por_vendedor'][0]['total']);
        $this->assertSame(159.0, (float) $data['por_cajero'][0]['total']);
        $this->assertCount(1, $data['por_sucursal']); // todas: desglose por sucursal

        // Periodo largo: se agrupa por mes.
        $this->getJson('/api/reportes/ventas?desde='.today()->subDays(90)->toDateString().'&hasta='.today()->toDateString())
            ->assertOk()->assertJsonPath('data.agrupacion', 'mes')->assertJsonPath('data.resumen.tickets', 4);
    }

    public function test_supervisor_siempre_ve_su_sucursal(): void
    {
        $this->vender([['producto_id' => $this->torta->id, 'cantidad' => 1]], 75);
        $suc02 = Sucursal::where('codigo', 'SUC-02')->value('id');

        Sanctum::actingAs($this->usuario('LMARTINEZ')); // supervisor de SUC-02
        $this->getJson("/api/reportes/ventas?{$this->periodo()}&sucursal_id={$this->suc01->id}")
            ->assertOk()
            ->assertJsonPath('data.sucursal_id', $suc02)
            ->assertJsonPath('data.resumen.tickets', 0)
            ->assertJsonPath('data.por_sucursal', []);
    }

    public function test_validaciones(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));

        $this->getJson('/api/reportes/ventas')->assertUnprocessable()->assertJsonValidationErrors(['desde', 'hasta']);
        $this->getJson('/api/reportes/ventas?desde=2026-12-10&hasta=2026-12-01')
            ->assertUnprocessable()->assertJsonValidationErrors('hasta');
        $this->getJson('/api/reportes/ventas?desde='.today()->toDateString().'&hasta='.today()->addDay()->toDateString())
            ->assertUnprocessable()->assertJsonValidationErrors('hasta');
        $this->getJson('/api/reportes/ventas?desde='.today()->subYears(2)->toDateString().'&hasta='.today()->toDateString())
            ->assertUnprocessable()->assertJsonValidationErrors('desde');
    }

    public function test_descarga_excel(): void
    {
        $this->vender([['producto_id' => $this->torta->id, 'cantidad' => 2]], 150);

        Sanctum::actingAs($this->usuario('CATARAMA'));
        $respuesta = $this->get('/api/reportes/ventas/excel?'.$this->periodo(), ['Accept' => 'application/json']);
        $respuesta->assertOk()->assertDownload('ventas_'.today()->subDays(6)->toDateString().'_al_'.today()->toDateString().'.xlsx');

        $archivo = tempnam(sys_get_temp_dir(), 'xlsx');
        file_put_contents($archivo, $respuesta->streamedContent());
        $libro = IOFactory::load($archivo);
        unlink($archivo);

        $this->assertSame(
            ['Resumen', 'Por día', 'Por producto', 'Por vendedor', 'Por cajero', 'Por método de pago', 'Por comprobante', 'Por sucursal'],
            $libro->getSheetNames(),
        );
        $this->assertSame(150.0, (float) $libro->getSheetByName('Resumen')->getCell('B6')->getValue());
        $this->assertSame('Torta Tres Leches', $libro->getSheetByName('Por producto')->getCell('A2')->getValue());
    }
}
