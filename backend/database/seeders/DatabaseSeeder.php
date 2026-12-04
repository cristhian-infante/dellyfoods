<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $this->call([
            EmpresaSeeder::class,
            SucursalSeeder::class,
            SerieComprobanteSeeder::class,
            RolesPermisosSeeder::class,
            UsuarioSeeder::class,
            CategoriaSeeder::class,
            ProductoSeeder::class,
            ProveedorSeeder::class,
            RecetaSeeder::class,
        ]);
    }
}
