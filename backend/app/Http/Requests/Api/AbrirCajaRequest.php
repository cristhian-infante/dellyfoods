<?php

namespace App\Http\Requests\Api;

use App\Enums\Turno;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AbrirCajaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    public function rules(): array
    {
        return [
            // Quien tiene sucursal asignada abre la suya; el gerente debe indicarla.
            'sucursal_id' => [
                Rule::requiredIf(fn () => (bool) $this->user()?->accedeATodasLasSucursales()),
                'nullable', 'integer',
                Rule::exists('sucursales', 'id')->where('activo', true),
            ],
            'turno' => ['required', Rule::enum(Turno::class)],
            'monto_inicial' => ['required', 'numeric', 'min:0', 'max:9999999.99'],
            'observaciones' => ['nullable', 'string', 'max:500'],
        ];
    }
}
