<?php

namespace Database\Seeders;

use App\Models\Sucursal;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Una serie por tipo de comprobante y sucursal: T = ticket, B = boleta, F = factura.
 * SUC-01: T001, B001, F001 | SUC-02: T002, B002, F002.
 */
class SerieComprobanteSeeder extends Seeder
{
    private const PREFIJOS = ['ticket' => 'T', 'boleta' => 'B', 'factura' => 'F'];

    public function run(): void
    {
        foreach (Sucursal::orderBy('id')->get()->values() as $i => $sucursal) {
            $correlativo = str_pad((string) ($i + 1), 3, '0', STR_PAD_LEFT);

            foreach (self::PREFIJOS as $tipo => $prefijo) {
                DB::table('series_comprobante')->updateOrInsert(
                    ['serie' => $prefijo.$correlativo],
                    [
                        'sucursal_id' => $sucursal->id,
                        'tipo_comprobante' => $tipo,
                        'activo' => true,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]
                );
            }
        }
    }
}
