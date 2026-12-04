<?php

namespace Database\Seeders;

use App\Models\Sucursal;
use Illuminate\Database\Seeder;

class SucursalSeeder extends Seeder
{
    public function run(): void
    {
        $sucursales = [
            ['codigo' => 'SUC-01', 'nombre' => 'Panadería Principal', 'direccion' => 'Av. Grau 120', 'telefono' => '987654321'],
            ['codigo' => 'SUC-02', 'nombre' => 'Panadería Secundaria', 'direccion' => 'Calle Lima 455', 'telefono' => '987654322'],
        ];

        foreach ($sucursales as $sucursal) {
            Sucursal::updateOrCreate(['codigo' => $sucursal['codigo']], $sucursal + ['activo' => true]);
        }
    }
}
