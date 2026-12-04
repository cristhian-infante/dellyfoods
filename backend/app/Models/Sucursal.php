<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use App\Models\User;

class Sucursal extends Model
{
    use HasFactory;

    protected $table = 'sucursales';

    protected $fillable = [
        'codigo',
        'nombre',
        'direccion',
        'telefono',
        'activo',
    ];

    public function users(): HasMany
    {
        return $this->hasMany(User::class, 'sucursal_id');
    }

    protected function casts(): array
    {
        return [
            'activo' => 'boolean',
        ];
    }
}