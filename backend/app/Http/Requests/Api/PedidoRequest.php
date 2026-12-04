<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Pedido que arma el vendedor. Precios y stock los resuelve VentaService. */
class PedidoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    public function rules(): array
    {
        return [
            'sucursal_id' => [
                Rule::requiredIf(fn () => (bool) $this->user()?->accedeATodasLasSucursales()),
                'nullable', 'integer',
                Rule::exists('sucursales', 'id')->where('activo', true),
            ],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.producto_id' => ['required', 'integer', 'distinct', 'exists:productos,id'],
            'items.*.cantidad' => ['required', 'numeric', 'gt:0', 'max:99999.999'],
            'observaciones' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'items.required' => 'Agrega al menos un producto.',
            'items.min' => 'Agrega al menos un producto.',
            'items.*.producto_id.distinct' => 'Un producto está repetido en el pedido.',
        ];
    }
}
