<?php

namespace Database\Seeders;

use App\Models\Empresa;
use Illuminate\Database\Seeder;

/** Datos provisionales del emisor: se corrigen en Configuración › General. */
class EmpresaSeeder extends Seeder
{
    public function run(): void
    {
        Empresa::query()->firstOrCreate([], [
            'ruc' => '20000000000',
            'razon_social' => 'DELLY FOODS S.A.C.',
            'nombre_comercial' => 'DELLY FOODS',
            'direccion_fiscal' => null,
            'mensaje_comprobante' => '¡Gracias por su compra!',
        ]);
    }
}
