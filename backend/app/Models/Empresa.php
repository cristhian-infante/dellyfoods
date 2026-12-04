<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Datos del emisor (fila única). */
class Empresa extends Model
{
    protected $table = 'empresa';

    protected $fillable = [
        'ruc',
        'razon_social',
        'nombre_comercial',
        'direccion_fiscal',
        'telefono',
        'correo',
        'mensaje_comprobante',
    ];

    /** La fila de la empresa; la crea con valores provisionales si aún no existe. */
    public static function actual(): self
    {
        return static::query()->firstOrCreate([], [
            'ruc' => '20000000000',
            'razon_social' => 'MI EMPRESA S.A.C.',
        ]);
    }
}
