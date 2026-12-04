<?php

namespace App\Http\Requests\Api;

use App\Enums\CondicionPago;
use App\Enums\MetodoPago;
use App\Enums\TipoComprobanteCompra;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Registro de compra. Los costos unitarios incluyen IGV.
 * Factura y boleta exigen proveedor y número; "sin comprobante" no lleva número.
 */
class CompraRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    protected function prepareForValidation(): void
    {
        foreach (['serie_comprobante', 'numero_comprobante', 'observaciones'] as $campo) {
            $valor = $this->input($campo);
            if (is_string($valor)) {
                $valor = trim($valor);
                $valor = $campo === 'observaciones' ? $valor : mb_strtoupper($valor);
                $this->merge([$campo => $valor === '' ? null : $valor]);
            }
        }
        $this->merge(['fecha_compra' => $this->input('fecha_compra') ?: now()->toDateString()]);
    }

    public function rules(): array
    {
        $conComprobante = in_array($this->input('tipo_comprobante'), ['factura', 'boleta'], true);
        $tieneNumero = $this->input('tipo_comprobante') !== TipoComprobanteCompra::SinComprobante->value;
        $contado = $this->input('condicion_pago') === CondicionPago::Contado->value;

        return [
            'sucursal_id' => ['nullable', 'integer', Rule::exists('sucursales', 'id')->where('activo', true)],
            'proveedor_id' => [
                Rule::requiredIf($conComprobante), 'nullable', 'integer',
                Rule::exists('proveedores', 'id')->where('activo', true),
            ],
            'tipo_comprobante' => ['required', Rule::enum(TipoComprobanteCompra::class)],
            'serie_comprobante' => ['nullable', 'string', 'max:10'],
            'numero_comprobante' => [
                Rule::requiredIf($conComprobante), 'nullable', 'string', 'max:20',
                Rule::when($tieneNumero && $this->filled('proveedor_id'), [
                    Rule::unique('compras')->where(fn ($q) => $q
                        ->where('proveedor_id', $this->input('proveedor_id'))
                        ->where('tipo_comprobante', $this->input('tipo_comprobante'))
                        ->where('serie_comprobante', $this->input('serie_comprobante'))
                        ->where('estado', 'registrada')),
                ]),
            ],
            'condicion_pago' => ['required', Rule::enum(CondicionPago::class)],
            'metodo_pago' => [Rule::requiredIf($contado), 'nullable', Rule::enum(MetodoPago::class)],
            'pagado_desde_caja' => ['sometimes', 'boolean'],
            'fecha_compra' => ['required', 'date', 'before_or_equal:today'],
            'fecha_vencimiento' => ['nullable', 'date', 'after_or_equal:fecha_compra'],
            'observaciones' => ['nullable', 'string', 'max:500'],
            'items' => ['required', 'array', 'min:1', 'max:200'],
            'items.*.producto_id' => ['required', 'integer', 'distinct', 'exists:productos,id'],
            'items.*.cantidad' => ['required', 'numeric', 'gt:0', 'max:999999'],
            'items.*.costo_unitario' => ['required', 'numeric', 'min:0', 'max:999999'],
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
            'proveedor_id.required' => 'Elige el proveedor (obligatorio para factura y boleta).',
            'numero_comprobante.required' => 'Ingresa el número del comprobante.',
            'numero_comprobante.unique' => 'Ya registraste ese comprobante de este proveedor.',
            'metodo_pago.required' => 'Elige cómo se pagó.',
            'items.required' => 'Agrega al menos un producto.',
            'items.min' => 'Agrega al menos un producto.',
            'items.*.producto_id.distinct' => 'El producto está repetido.',
            'items.*.cantidad.gt' => 'La cantidad debe ser mayor a cero.',
            'fecha_compra.before_or_equal' => 'La fecha de compra no puede ser futura.',
            'fecha_vencimiento.after_or_equal' => 'El vencimiento no puede ser antes de la compra.',
        ];
    }

    public function attributes(): array
    {
        return [
            'items.*.cantidad' => 'cantidad',
            'items.*.costo_unitario' => 'costo',
            'fecha_compra' => 'fecha de compra',
            'fecha_vencimiento' => 'fecha de vencimiento',
        ];
    }
}
