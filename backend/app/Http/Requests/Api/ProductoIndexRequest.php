<?php

namespace App\Http\Requests\Api;

use App\Enums\TipoProducto;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Filtros del listado de productos. */
class ProductoIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'categoria_id' => ['nullable', 'integer', 'exists:categorias,id'],
            'tipo' => ['nullable', Rule::enum(TipoProducto::class)],
            'estado' => ['nullable', Rule::in(['activos', 'inactivos', 'todos'])],
            'bajo_stock' => ['nullable', 'boolean'],
            // Solo lo que se puede vender (excluye insumos): catálogo del punto de venta.
            'vendible' => ['nullable', 'boolean'],
            'sucursal_id' => ['nullable', 'integer', 'exists:sucursales,id'],
            // Productos puntuales (ej. stock de los insumos de una orden de producción).
            'ids' => ['nullable', 'array', 'max:100'],
            'ids.*' => ['integer'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
