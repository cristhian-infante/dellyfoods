<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin User */
class UsuarioResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'apellido' => $this->apellido,
            'nombre_completo' => trim($this->name.' '.$this->apellido),
            'username' => $this->username,
            'email' => $this->email,
            'telefono' => $this->telefono,
            'direccion' => $this->direccion,
            'tipo_documento' => $this->tipo_documento,
            'numero_documento' => $this->numero_documento,
            'rol' => $this->whenLoaded('roles', fn () => $this->roles->first()?->name),
            'sucursal_id' => $this->sucursal_id,
            'sucursal' => $this->whenLoaded('sucursal', fn () => $this->sucursal
                ? ['id' => $this->sucursal->id, 'nombre' => $this->sucursal->nombre]
                : null),
            'activo' => (bool) $this->activo,
            // Último inicio de sesión; null si nunca ingresó.
            'ultimo_acceso' => $this->ultimo_ingreso_en?->toIso8601String(),
            'es_yo' => $request->user()?->id === $this->id,
            'creado_en' => $this->created_at?->toIso8601String(),
        ];
    }
}
