<?php

namespace Database\Seeders;

use App\Models\Producto;
use App\Models\Receta;
use Illuminate\Database\Seeder;

/** Recetas de ejemplo (idempotente). Cantidades de insumo en la unidad del insumo. */
class RecetaSeeder extends Seeder
{
    public function run(): void
    {
        $productos = Producto::whereIn('sku', ['PROD-PAN-01', 'PROD-TOR-03', 'INS-HAR-50', 'INS-LEC-01'])->pluck('id', 'sku');

        $recetas = [
            [
                'sku' => 'PROD-PAN-01',
                'nombre' => 'Pan francés (1 saco)',
                'cantidad_rendimiento' => 1500,
                'insumos' => ['INS-HAR-50' => 1],
            ],
            [
                'sku' => 'PROD-TOR-03',
                'nombre' => 'Torta tres leches',
                'cantidad_rendimiento' => 1,
                'insumos' => ['INS-HAR-50' => 0.02, 'INS-LEC-01' => 0.25],
            ],
        ];

        foreach ($recetas as $datos) {
            if (! $productos->has($datos['sku'])) {
                continue;
            }
            $receta = Receta::updateOrCreate(
                ['producto_id' => $productos[$datos['sku']], 'nombre' => $datos['nombre']],
                ['cantidad_rendimiento' => $datos['cantidad_rendimiento'], 'activo' => true],
            );
            foreach ($datos['insumos'] as $sku => $cantidad) {
                if ($productos->has($sku)) {
                    $receta->detalles()->updateOrCreate(['insumo_producto_id' => $productos[$sku]], ['cantidad' => $cantidad]);
                }
            }
        }
    }
}
