<?php

namespace App\Http\Requests\Api;

use App\Enums\CategoriaGasto;
use App\Enums\MetodoPago;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/** Registro de gasto. "Dinero de la caja" solo aplica si se pagó en efectivo. */
class GastoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    protected function prepareForValidation(): void
    {
        foreach (['numero_comprobante', 'descripcion'] as $campo) {
            $valor = $this->input($campo);
            if (is_string($valor)) {
                $valor = trim($valor);
                $valor = $campo === 'numero_comprobante' ? mb_strtoupper($valor) : $valor;
                $this->merge([$campo => $valor === '' ? null : $valor]);
            }
        }
        $this->merge(['fecha_gasto' => $this->input('fecha_gasto') ?: now()->toDateString()]);
    }

    public function rules(): array
    {
        return [
            'sucursal_id' => ['nullable', 'integer', Rule::exists('sucursales', 'id')->where('activo', true)],
            'categoria' => ['required', Rule::enum(CategoriaGasto::class)],
            'descripcion' => ['required', 'string', 'min:3', 'max:255'],
            'monto' => ['required', 'numeric', 'gt:0', 'max:9999999'],
            'metodo_pago' => ['required', Rule::enum(MetodoPago::class)],
            'pagado_desde_caja' => ['sometimes', 'boolean'],
            'fecha_gasto' => ['required', 'date', 'before_or_equal:today'],
            'numero_comprobante' => ['nullable', 'string', 'max:30'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                if ($this->boolean('pagado_desde_caja') && $this->input('metodo_pago') !== MetodoPago::Efectivo->value) {
                    $validator->errors()->add('pagado_desde_caja', 'Solo un pago en efectivo puede salir de la caja.');
                }
            },
        ];
    }

    public function messages(): array
    {
        return [
            'descripcion.required' => 'Describe el gasto (ej. "Recibo de luz noviembre").',
            'monto.gt' => 'El monto debe ser mayor a cero.',
            'fecha_gasto.before_or_equal' => 'La fecha no puede ser futura.',
        ];
    }
}
