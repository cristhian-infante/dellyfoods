<?php

namespace App\Http\Requests\Api;

use App\Enums\MetodoPago;
use Illuminate\Foundation\Http\FormRequest;

/** Arqueo de cierre: el monto contado de cada método de pago. */
class CerrarCajaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    public function rules(): array
    {
        $reglas = [
            'declarados' => ['required', 'array'],
            'observaciones' => ['nullable', 'string', 'max:500'],
        ];

        foreach (MetodoPago::values() as $metodo) {
            $reglas["declarados.$metodo"] = ['required', 'numeric', 'min:0', 'max:9999999.99'];
        }

        return $reglas;
    }

    public function attributes(): array
    {
        return [
            'declarados.efectivo' => 'efectivo contado',
            'declarados.yape_plin' => 'Yape/Plin',
            'declarados.tarjeta' => 'tarjeta',
            'declarados.transferencia' => 'transferencia',
        ];
    }
}
