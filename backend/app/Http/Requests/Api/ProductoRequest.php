<?php

namespace App\Http\Requests\Api;

use App\Enums\AfectacionIgv;
use App\Enums\TipoProducto;
use App\Enums\UnidadMedida;
use App\Models\Producto;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Crear (POST) o editar (PUT) un producto. */
class ProductoRequest extends FormRequest
{
    /** Unidades en que se expresa el contenido de un saco, caja, paquete… */
    public const UNIDADES_CONTENIDO = ['kg', 'g', 'lt', 'ml', 'und'];

    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'sku' => is_string($this->sku) ? mb_strtoupper(trim($this->sku)) : $this->sku,
            'nombre' => is_string($this->nombre) ? trim($this->nombre) : $this->nombre,
            'codigo_barras' => is_string($this->codigo_barras) && trim($this->codigo_barras) !== ''
                ? trim($this->codigo_barras)
                : null,
            // Contenido vacío = sin contenido.
            'contenido_cantidad' => $this->filled('contenido_cantidad') ? $this->contenido_cantidad : null,
            'contenido_unidad' => $this->filled('contenido_unidad') ? $this->contenido_unidad : null,
        ]);
    }

    public function rules(): array
    {
        /** @var Producto|null $producto */
        $producto = $this->route('producto');

        return [
            // Debe ser una categoría activa, salvo que el producto ya la tenga (aunque se haya desactivado).
            'categoria_id' => [
                'required', 'integer',
                $producto && (int) $this->input('categoria_id') === $producto->categoria_id
                    ? Rule::exists('categorias', 'id')
                    : Rule::exists('categorias', 'id')->where('activo', true),
            ],
            'sku' => ['required', 'string', 'max:50', Rule::unique('productos', 'sku')->ignore($producto?->id)],
            'codigo_barras' => ['nullable', 'string', 'max:50', Rule::unique('productos', 'codigo_barras')->ignore($producto?->id)],
            'nombre' => ['required', 'string', 'max:255'],
            'descripcion' => ['nullable', 'string', 'max:1000'],
            'tipo' => ['required', Rule::enum(TipoProducto::class)],
            'unidad' => ['required', Rule::enum(UnidadMedida::class)],
            'afectacion_igv' => ['required', Rule::enum(AfectacionIgv::class)],
            'precio_venta' => ['required', 'numeric', 'min:0', 'max:9999999999.99'],
            'precio_costo' => ['required', 'numeric', 'min:0', 'max:99999999.9999'],
            'stock_minimo' => ['required', 'numeric', 'min:0', 'max:999999999.999'],
            // Contenido de cada unidad (ej. 1 saco = 50 kg): ambos o ninguno, y en otra unidad.
            'contenido_cantidad' => ['nullable', 'required_with:contenido_unidad', 'numeric', 'gt:0', 'max:999999.999'],
            'contenido_unidad' => [
                'nullable', 'required_with:contenido_cantidad',
                Rule::in(self::UNIDADES_CONTENIDO), 'different:unidad',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'contenido_cantidad.required_with' => 'Indica cuánto contiene cada unidad (ej. 50).',
            'contenido_unidad.required_with' => 'Indica en qué unidad está el contenido (ej. kg).',
            'contenido_unidad.different' => 'El contenido debe estar en una unidad distinta a la del producto.',
        ];
    }
}
