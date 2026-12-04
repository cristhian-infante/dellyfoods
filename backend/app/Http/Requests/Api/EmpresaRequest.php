<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

class EmpresaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    protected function prepareForValidation(): void
    {
        foreach ($this->only(['ruc', 'razon_social', 'nombre_comercial', 'direccion_fiscal', 'telefono', 'correo', 'mensaje_comprobante']) as $campo => $valor) {
            if (is_string($valor)) {
                $valor = trim($valor);
                $this->merge([$campo => $valor === '' ? null : $valor]);
            }
        }
        if (is_string($this->input('razon_social'))) {
            $this->merge(['razon_social' => mb_strtoupper($this->input('razon_social'))]);
        }
    }

    public function rules(): array
    {
        return [
            'ruc' => ['required', 'regex:/^(10|15|17|20)\d{9}$/'],
            'razon_social' => ['required', 'string', 'max:255'],
            'nombre_comercial' => ['nullable', 'string', 'max:255'],
            'direccion_fiscal' => ['nullable', 'string', 'max:255'],
            'telefono' => ['nullable', 'string', 'max:30'],
            'correo' => ['nullable', 'email', 'max:255'],
            'mensaje_comprobante' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function messages(): array
    {
        return [
            'ruc.regex' => 'El RUC debe tener 11 dígitos y empezar con 10, 15, 17 o 20.',
        ];
    }

    public function attributes(): array
    {
        return [
            'razon_social' => 'razón social',
            'nombre_comercial' => 'nombre comercial',
            'direccion_fiscal' => 'dirección fiscal',
            'telefono' => 'teléfono',
            'mensaje_comprobante' => 'mensaje del comprobante',
        ];
    }
}
