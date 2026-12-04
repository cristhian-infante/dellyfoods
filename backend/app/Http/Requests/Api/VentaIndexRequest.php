<?php

namespace App\Http\Requests\Api;

use App\Enums\EstadoVenta;
use App\Enums\TipoComprobanteVenta;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class VentaIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    public function rules(): array
    {
        return [
            'estado' => ['nullable', Rule::enum(EstadoVenta::class)],
            'tipo_comprobante' => ['nullable', Rule::enum(TipoComprobanteVenta::class)],
            'sucursal_id' => ['nullable', 'integer', 'exists:sucursales,id'],
            'sesion_caja_id' => ['nullable', 'integer', 'exists:sesiones_caja,id'],
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date', 'after_or_equal:desde'],
            'q' => ['nullable', 'string', 'max:100'],
            'mios' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
