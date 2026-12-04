<?php

namespace App\Http\Requests\Api;

use App\Enums\TipoProducto;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Receta: producto terminado, rendimiento (cuántas unidades salen) e insumos con su cantidad
 * en la unidad del insumo.
 */
class RecetaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    protected function prepareForValidation(): void
    {
        foreach (['nombre', 'descripcion'] as $campo) {
            $valor = $this->input($campo);
            if (is_string($valor)) {
                $valor = trim($valor);
                $this->merge([$campo => $valor === '' ? null : $valor]);
            }
        }
    }

    public function rules(): array
    {
        return [
            'producto_id' => [
                'required', 'integer',
                Rule::exists('productos', 'id')
                    ->where('activo', true)
                    ->whereIn('tipo', [TipoProducto::ProductoTerminado->value, TipoProducto::Ambos->value]),
            ],
            'nombre' => ['required', 'string', 'max:100'],
            'descripcion' => ['nullable', 'string', 'max:500'],
            'cantidad_rendimiento' => ['required', 'numeric', 'gt:0', 'max:999999'],
            'activo' => ['sometimes', 'boolean'],
            'insumos' => ['required', 'array', 'min:1', 'max:50'],
            'insumos.*.insumo_producto_id' => ['required', 'integer', 'distinct', Rule::exists('productos', 'id')],
            'insumos.*.cantidad' => ['required', 'numeric', 'gt:0', 'max:999999'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $productoId = (int) $this->input('producto_id');
                foreach ((array) $this->input('insumos', []) as $i => $insumo) {
                    if ((int) ($insumo['insumo_producto_id'] ?? 0) === $productoId) {
                        $validator->errors()->add("insumos.$i.insumo_producto_id", 'Un producto no puede ser insumo de sí mismo.');
                    }
                }
            },
        ];
    }

    public function messages(): array
    {
        return [
            'producto_id.exists' => 'Elige un producto terminado activo.',
            'insumos.required' => 'Agrega al menos un insumo.',
            'insumos.min' => 'Agrega al menos un insumo.',
            'insumos.*.insumo_producto_id.distinct' => 'El insumo está repetido.',
            'insumos.*.cantidad.gt' => 'La cantidad debe ser mayor a cero.',
            'cantidad_rendimiento.gt' => 'El rendimiento debe ser mayor a cero.',
        ];
    }
}
