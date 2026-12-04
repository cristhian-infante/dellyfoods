<?php

namespace Database\Seeders;

use App\Models\Categoria;
use App\Models\Producto;
use Illuminate\Database\Seeder;

class ProductoSeeder extends Seeder
{
    public function run(): void
    {
        $categorias = Categoria::pluck('id', 'nombre');

        $productos = [
            ['sku' => 'INS-HAR-50', 'nombre' => 'Harina Pastelera Saco 50kg', 'categoria' => 'Insumos', 'tipo' => 'insumo', 'unidad' => 'saco', 'contenido_cantidad' => 50, 'contenido_unidad' => 'kg', 'precio_venta' => 0, 'precio_costo' => 120, 'stock_minimo' => 3],
            ['sku' => 'INS-LEC-01', 'nombre' => 'Leche Evaporada Caja', 'categoria' => 'Insumos', 'tipo' => 'insumo', 'unidad' => 'caja', 'precio_venta' => 0, 'precio_costo' => 85, 'stock_minimo' => 2],
            ['sku' => 'PROD-PAN-01', 'nombre' => 'Pan Francés', 'categoria' => 'Panadería', 'tipo' => 'producto_terminado', 'unidad' => 'und', 'precio_venta' => 0.30, 'precio_costo' => 0.12, 'stock_minimo' => 100],
            ['sku' => 'PROD-TOR-03', 'nombre' => 'Torta Tres Leches', 'categoria' => 'Pastelería', 'tipo' => 'producto_terminado', 'unidad' => 'und', 'precio_venta' => 75, 'precio_costo' => 42, 'stock_minimo' => 3],
            ['sku' => 'PROD-GAS-60', 'nombre' => 'Gaseosa 600ml', 'categoria' => 'Bebidas', 'tipo' => 'producto_terminado', 'unidad' => 'und', 'precio_venta' => 5.73, 'precio_costo' => 3.50, 'stock_minimo' => 12],
        ];

        foreach ($productos as $producto) {
            $categoria = $producto['categoria'];
            unset($producto['categoria']);

            Producto::updateOrCreate(
                ['sku' => $producto['sku']],
                $producto + [
                    'categoria_id' => $categorias[$categoria],
                    'afectacion_igv' => 'gravado',
                    'activo' => true,
                ]
            );
        }
    }
}
