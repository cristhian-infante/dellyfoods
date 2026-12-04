<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, HasRoles, Notifiable;

    protected $fillable = [
        'sucursal_id',
        'name',
        'apellido',
        'tipo_documento',
        'numero_documento',
        'email',
        'username',
        'telefono',
        'direccion',
        'activo',
        'password',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'activo' => 'boolean',
            'ultimo_ingreso_en' => 'datetime',
        ];
    }

    public function sucursal(): BelongsTo
    {
        return $this->belongsTo(Sucursal::class, 'sucursal_id');
    }

    /** Sin sucursal asignada = acceso a todas (ej. gerente general). */
    public function accedeATodasLasSucursales(): bool
    {
        return $this->sucursal_id === null;
    }

    /**
     * Sucursal a usar en una consulta u operación.
     * Un usuario con sucursal asignada siempre trabaja con la suya, pida lo que pida.
     * Quien accede a todas usa la solicitada (o null = todas).
     */
    public function resolverSucursalId(?int $solicitada): ?int
    {
        return $this->accedeATodasLasSucursales() ? $solicitada : $this->sucursal_id;
    }

    /** Si puede ver u operar registros (venta, caja…) de la sucursal indicada. */
    public function puedeOperarEnSucursal(int $sucursalId): bool
    {
        return $this->accedeATodasLasSucursales() || $this->sucursal_id === $sucursalId;
    }
}
