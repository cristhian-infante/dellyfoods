<?php

namespace App\Http\Requests\Api;

use App\Enums\TipoDocumentoIdentidad;
use App\Models\Proveedor;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ProveedorRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    protected function prepareForValidation(): void
    {
        foreach ($this->only(['numero_documento', 'contacto', 'telefono', 'correo', 'direccion']) as $campo => $valor) {
            if (is_string($valor)) {
                $valor = trim($valor);
                $this->merge([$campo => $valor === '' ? null : $valor]);
            }
        }
        if (is_string($this->nombre)) {
            $this->merge(['nombre' => mb_strtoupper(trim($this->nombre))]);
        }
        if ($this->input('tipo_documento') === '') {
            $this->merge(['tipo_documento' => null]);
        }
    }

    public function rules(): array
    {
        /** @var Proveedor|null $proveedor */
        $proveedor = $this->route('proveedor');

        return [
            'nombre' => ['required', 'string', 'max:255'],
            'tipo_documento' => ['nullable', 'required_with:numero_documento', Rule::enum(TipoDocumentoIdentidad::class)],
            'numero_documento' => [
                'nullable', 'string', 'max:20',
                Rule::unique('proveedores')->where('tipo_documento', $this->input('tipo_documento'))->ignore($proveedor?->id),
                Rule::when($this->input('tipo_documento') === 'dni', ['regex:/^\d{8}$/']),
                Rule::when($this->input('tipo_documento') === 'ruc', ['regex:/^(10|15|17|20)\d{9}$/']),
            ],
            'contacto' => ['nullable', 'string', 'max:255'],
            'telefono' => ['nullable', 'string', 'max:20'],
            'correo' => ['nullable', 'email', 'max:255'],
            'direccion' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function messages(): array
    {
        return [
            'numero_documento.regex' => 'El número no tiene el formato correcto (DNI: 8 dígitos, RUC: 11 dígitos).',
            'numero_documento.unique' => 'Ya existe un proveedor con ese documento.',
            'tipo_documento.required_with' => 'Elige el tipo de documento.',
        ];
    }

    public function attributes(): array
    {
        return [
            'numero_documento' => 'número de documento',
            'telefono' => 'teléfono',
            'direccion' => 'dirección',
        ];
    }
}
