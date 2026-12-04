<?php

namespace App\Http\Requests\Api;

use App\Enums\TipoDocumentoIdentidad;
use App\Models\Cliente;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ClienteRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'numero_documento' => is_string($this->numero_documento) ? trim($this->numero_documento) ?: null : $this->numero_documento,
            'nombre' => is_string($this->nombre) ? mb_strtoupper(trim($this->nombre)) : $this->nombre,
        ]);
    }

    public function rules(): array
    {
        /** @var Cliente|null $cliente */
        $cliente = $this->route('cliente');

        return [
            'tipo_documento' => ['nullable', 'required_with:numero_documento', Rule::enum(TipoDocumentoIdentidad::class)],
            'numero_documento' => [
                'nullable', 'string', 'max:20',
                Rule::unique('clientes')->where('tipo_documento', $this->input('tipo_documento'))->ignore($cliente?->id),
                Rule::when($this->input('tipo_documento') === 'dni', ['regex:/^\d{8}$/']),
                Rule::when($this->input('tipo_documento') === 'ruc', ['regex:/^(10|15|17|20)\d{9}$/']),
            ],
            'nombre' => ['required', 'string', 'max:255'],
            'direccion' => ['nullable', 'string', 'max:255'],
            'telefono' => ['nullable', 'string', 'max:20'],
            'correo' => ['nullable', 'email', 'max:255'],
        ];
    }

    public function messages(): array
    {
        return [
            'numero_documento.regex' => 'El número no tiene el formato correcto (DNI: 8 dígitos, RUC: 11 dígitos).',
            'numero_documento.unique' => 'Ya existe un cliente con ese documento.',
        ];
    }
}
