<?php

namespace Database\Seeders;

use App\Models\Categoria;
use Illuminate\Database\Seeder;

class CategoriaSeeder extends Seeder
{
    public function run(): void
    {
        $categorias = [
            'Embutidos' => 'Jamones, salchichas, chorizos y demás embutidos de elaboración propia',
            'Panadería' => 'Panes de elaboración propia',
            'Pastelería' => 'Tortas, bocaditos y postres',
            'Bebidas' => 'Gaseosas, aguas y jugos',
            'Insumos' => 'Materia prima para producción',
        ];

        foreach ($categorias as $nombre => $descripcion) {
            Categoria::updateOrCreate(
                ['nombre' => $nombre],
                ['descripcion' => $descripcion, 'activo' => true]
            );
        }
    }
}
