<?php

namespace App\Models;

use App\Enums\TipoDocumentoIdentidad;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Cliente extends Model
{
    protected $table = 'clientes';

    protected $fillable = [
        'tipo_documento',
        'numero_documento',
        'nombre',
        'direccion',
        'telefono',
        'correo',
        'activo',
    ];

    protected function casts(): array
    {
        return [
            'tipo_documento' => TipoDocumentoIdentidad::class,
            'activo' => 'boolean',
        ];
    }

    public function ventas(): HasMany
    {
        return $this->hasMany(Venta::class);
    }
}
