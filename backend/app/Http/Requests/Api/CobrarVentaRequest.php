<?php

namespace App\Http\Requests\Api;

use App\Enums\MetodoPago;
use App\Enums\TipoComprobanteVenta;
use App\Enums\TipoDocumentoIdentidad;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Cobro de un pedido. Las reglas que dependen del total (factura con RUC,
 * boleta > S/ 700 con documento, pagos = total) las aplica VentaService.
 */
class CobrarVentaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    protected function prepareForValidation(): void
    {
        foreach (['cliente_doc_numero', 'cliente_nombre', 'cliente_direccion'] as $campo) {
            if (is_string($this->input($campo))) {
                $valor = trim($this->input($campo));
                $this->merge([$campo => $valor === '' ? null : $valor]);
            }
        }
        if (is_string($this->input('cliente_nombre'))) {
            $this->merge(['cliente_nombre' => mb_strtoupper($this->input('cliente_nombre'))]);
        }
    }

    public function rules(): array
    {
        return [
            'tipo_comprobante' => ['required', Rule::enum(TipoComprobanteVenta::class)],
            'cliente_id' => ['nullable', 'integer', 'exists:clientes,id'],
            'cliente_doc_tipo' => ['nullable', 'required_with:cliente_doc_numero', Rule::enum(TipoDocumentoIdentidad::class)],
            'cliente_doc_numero' => ['nullable', 'string', 'max:20'],
            'cliente_nombre' => ['nullable', 'required_with:cliente_doc_numero', 'string', 'max:255'],
            'cliente_direccion' => ['nullable', 'string', 'max:255'],
            'pagos' => ['required', 'array', 'min:1', 'max:4'],
            'pagos.*.metodo_pago' => ['required', Rule::enum(MetodoPago::class)],
            'pagos.*.monto' => ['required', 'numeric', 'gt:0', 'max:9999999.99'],
            'pagos.*.monto_recibido' => ['nullable', 'numeric', 'min:0', 'max:9999999.99'],
            'pagos.*.codigo_operacion' => ['nullable', 'string', 'max:50'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $tipo = $this->input('cliente_doc_tipo');
                $numero = (string) $this->input('cliente_doc_numero');
                if ($numero === '') {
                    return;
                }

                $formato = match ($tipo) {
                    TipoDocumentoIdentidad::Dni->value => ['/^\d{8}$/', 'El DNI debe tener 8 dígitos.'],
                    TipoDocumentoIdentidad::Ruc->value => ['/^(10|15|17|20)\d{9}$/', 'El RUC debe tener 11 dígitos y empezar con 10, 15, 17 o 20.'],
                    default => null,
                };

                if ($formato && ! preg_match($formato[0], $numero)) {
                    $validator->errors()->add('cliente_doc_numero', $formato[1]);
                }
            },
        ];
    }

    public function attributes(): array
    {
        return [
            'cliente_doc_tipo' => 'tipo de documento',
            'cliente_doc_numero' => 'número de documento',
            'cliente_nombre' => 'nombre o razón social',
            'cliente_direccion' => 'dirección',
            'pagos.*.metodo_pago' => 'método de pago',
            'pagos.*.monto' => 'monto',
            'pagos.*.monto_recibido' => 'monto recibido',
            'pagos.*.codigo_operacion' => 'código de operación',
        ];
    }
}
