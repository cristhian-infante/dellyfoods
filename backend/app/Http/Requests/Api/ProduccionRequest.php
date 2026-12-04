<?php

namespace App\Http\Requests\Api;

use App\Enums\TipoProducto;
use App\Enums\Turno;
use App\Models\Receta;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Orden de producción (crear/editar borrador y completar).
 * Cada ítem: producto terminado, receta opcional, cantidad producida e insumos usados (cantidad real).
 */
class ProduccionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    protected function prepareForValidation(): void
    {
        $observaciones = $this->input('observaciones');
        if (is_string($observaciones)) {
            $observaciones = trim($observaciones);
            $this->merge(['observaciones' => $observaciones === '' ? null : $observaciones]);
        }
        $this->merge(['fecha_produccion' => $this->input('fecha_produccion') ?: now()->toDateString()]);
    }

    public function rules(): array
    {
        return [
            'sucursal_id' => ['nullable', 'integer', Rule::exists('sucursales', 'id')->where('activo', true)],
            'fecha_produccion' => ['required', 'date'],
            'turno' => ['required', Rule::enum(Turno::class)],
            'observaciones' => ['nullable', 'string', 'max:500'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.producto_id' => [
                'required', 'integer', 'distinct',
                Rule::exists('productos', 'id')
                    ->where('activo', true)
                    ->whereIn('tipo', [TipoProducto::ProductoTerminado->value, TipoProducto::Ambos->value]),
            ],
            'items.*.receta_id' => ['nullable', 'integer', Rule::exists('recetas', 'id')],
            'items.*.cantidad_producida' => ['required', 'numeric', 'gt:0', 'max:999999'],
            'items.*.consumos' => ['present', 'array', 'max:50'],
            'items.*.consumos.*.insumo_producto_id' => ['required', 'integer', Rule::exists('productos', 'id')->where('activo', true)],
            'items.*.consumos.*.cantidad_real' => ['required', 'numeric', 'min:0', 'max:999999'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $items = (array) $this->input('items', []);
                $recetas = Receta::whereIn('id', array_filter(array_column($items, 'receta_id')))->pluck('producto_id', 'id');

                foreach ($items as $i => $item) {
                    $productoId = (int) ($item['producto_id'] ?? 0);
                    $recetaId = $item['receta_id'] ?? null;
                    if ($recetaId && $recetas->has($recetaId) && (int) $recetas[$recetaId] !== $productoId) {
                        $validator->errors()->add("items.$i.receta_id", 'La receta no corresponde a este producto.');
                    }

                    $vistos = [];
                    foreach ((array) ($item['consumos'] ?? []) as $j => $consumo) {
                        $insumoId = (int) ($consumo['insumo_producto_id'] ?? 0);
                        if ($insumoId === $productoId) {
                            $validator->errors()->add("items.$i.consumos.$j.insumo_producto_id", 'Un producto no puede ser insumo de sí mismo.');
                        }
                        if (isset($vistos[$insumoId])) {
                            $validator->errors()->add("items.$i.consumos.$j.insumo_producto_id", 'El insumo está repetido.');
                        }
                        $vistos[$insumoId] = true;
                    }
                }
            },
        ];
    }

    public function messages(): array
    {
        return [
            'items.required' => 'Agrega al menos un producto a producir.',
            'items.min' => 'Agrega al menos un producto a producir.',
            'items.*.producto_id.distinct' => 'El producto está repetido en la orden.',
            'items.*.producto_id.exists' => 'Solo se producen productos terminados activos.',
            'items.*.cantidad_producida.gt' => 'La cantidad debe ser mayor a cero.',
            'items.*.consumos.*.insumo_producto_id.exists' => 'El insumo no existe o está inactivo.',
        ];
    }
}
