<?php

namespace App\Http\Requests\Api;

use App\Enums\MotivoMovimientoInventario;
use App\Enums\TipoMovimientoInventario;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Ajuste manual de inventario de un producto en una sucursal.
 * Ventas, compras y producción generan sus propios movimientos; aquí solo
 * se permiten los motivos manuales.
 */
class AjusteStockRequest extends FormRequest
{
    /** Motivos permitidos según el sentido del ajuste. */
    public const MOTIVOS = [
        'entrada' => [
            MotivoMovimientoInventario::InventarioInicial,
            MotivoMovimientoInventario::AjusteManual,
        ],
        'salida' => [
            MotivoMovimientoInventario::Merma,
            MotivoMovimientoInventario::AjusteManual,
        ],
    ];

    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    public function rules(): array
    {
        $user = $this->user();

        return [
            // Quien tiene sucursal asignada siempre ajusta la suya; el gerente debe indicarla.
            'sucursal_id' => [
                Rule::requiredIf(fn () => (bool) $user?->accedeATodasLasSucursales()),
                'nullable',
                'integer',
                Rule::exists('sucursales', 'id')->where('activo', true),
            ],
            'tipo' => ['required', Rule::in([TipoMovimientoInventario::Entrada->value, TipoMovimientoInventario::Salida->value])],
            'motivo' => ['required', Rule::enum(MotivoMovimientoInventario::class)],
            'cantidad' => ['required', 'numeric', 'gt:0', 'max:999999999.999'],
            'costo_unitario' => ['nullable', 'numeric', 'min:0', 'max:99999999.9999'],
            'observaciones' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $tipo = $this->input('tipo');
                $motivo = MotivoMovimientoInventario::tryFrom((string) $this->input('motivo'));

                if (isset(self::MOTIVOS[$tipo]) && $motivo && ! in_array($motivo, self::MOTIVOS[$tipo], true)) {
                    $validator->errors()->add('motivo', 'El motivo no corresponde al tipo de ajuste.');
                }

                if ($motivo === MotivoMovimientoInventario::AjusteManual && blank($this->input('observaciones'))) {
                    $validator->errors()->add('observaciones', 'Indica la razón del ajuste manual en observaciones.');
                }
            },
        ];
    }
}
