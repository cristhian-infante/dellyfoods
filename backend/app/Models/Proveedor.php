<?php

namespace App\Models;

use App\Enums\TipoDocumentoIdentidad;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Proveedor extends Model
{
    protected $table = 'proveedores';

    protected $fillable = [
        'nombre',
        'tipo_documento',
        'numero_documento',
        'contacto',
        'telefono',
        'correo',
        'direccion',
        'activo',
    ];

    protected function casts(): array
    {
        return [
            'tipo_documento' => TipoDocumentoIdentidad::class,
            'activo' => 'boolean',
        ];
    }

    public function compras(): HasMany
    {
        return $this->hasMany(Compra::class, 'proveedor_id');
    }
}
