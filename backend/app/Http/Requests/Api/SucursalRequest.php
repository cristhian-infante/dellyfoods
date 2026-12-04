<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Datos editables de una sucursal (el código es fijo: lo usan las series y reportes). */
class SucursalRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    protected function prepareForValidation(): void
    {
        foreach ($this->only(['nombre', 'direccion', 'telefono']) as $campo => $valor) {
            if (is_string($valor)) {
                $valor = trim($valor);
                $this->merge([$campo => $valor === '' ? null : $valor]);
            }
        }
    }

    public function rules(): array
    {
        return [
            'nombre' => [
                'required', 'string', 'max:100',
                Rule::unique('sucursales', 'nombre')->ignore($this->route('sucursal')),
            ],
            'direccion' => ['nullable', 'string', 'max:255'],
            'telefono' => ['nullable', 'string', 'max:30'],
        ];
    }

    public function attributes(): array
    {
        return [
            'direccion' => 'dirección',
            'telefono' => 'teléfono',
        ];
    }
}
