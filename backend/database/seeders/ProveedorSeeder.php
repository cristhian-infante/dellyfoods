<?php

namespace Database\Seeders;

use App\Models\Proveedor;
use Illuminate\Database\Seeder;

/** Proveedores de ejemplo (datos ficticios). */
class ProveedorSeeder extends Seeder
{
    public function run(): void
    {
        $proveedores = [
            ['nombre' => 'MOLINERA DEL NORTE S.A.C.', 'tipo_documento' => 'ruc', 'numero_documento' => '20111111111', 'contacto' => 'Jorge Ramírez', 'telefono' => '944111222'],
            ['nombre' => 'DISTRIBUIDORA LÁCTEA S.R.L.', 'tipo_documento' => 'ruc', 'numero_documento' => '20222222222', 'contacto' => 'Rosa Medina', 'telefono' => '955333444'],
            ['nombre' => 'BEBIDAS DEL PACÍFICO S.A.', 'tipo_documento' => 'ruc', 'numero_documento' => '20333333333', 'contacto' => null, 'telefono' => null],
        ];

        foreach ($proveedores as $proveedor) {
            Proveedor::firstOrCreate(
                ['tipo_documento' => $proveedor['tipo_documento'], 'numero_documento' => $proveedor['numero_documento']],
                $proveedor + ['activo' => true],
            );
        }
    }
}
