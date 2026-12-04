<?php

namespace App\Http\Requests\Api;

use App\Enums\TipoDocumentoIdentidad;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;
use Spatie\Permission\Models\Role;

/**
 * Alta (POST) o edición (PUT) de un trabajador. La contraseña solo se pide al crear;
 * después se cambia con "Restablecer contraseña".
 */
class UsuarioRequest extends FormRequest
{
    /** Rol con acceso a todas las sucursales (sin sucursal asignada). */
    public const ROL_GERENTE = 'gerente_general';

    public function authorize(): bool
    {
        return true; // El permiso lo valida el middleware de la ruta.
    }

    protected function prepareForValidation(): void
    {
        $limpio = fn ($v) => is_string($v) && trim($v) !== '' ? trim($v) : null;

        $this->merge([
            'name' => is_string($this->name) ? trim($this->name) : $this->name,
            'apellido' => $limpio($this->apellido),
            'username' => is_string($this->username) ? mb_strtoupper(trim($this->username)) : $this->username,
            'email' => is_string($this->email) && trim($this->email) !== '' ? mb_strtolower(trim($this->email)) : null,
            'telefono' => $limpio($this->telefono),
            'direccion' => $limpio($this->direccion),
            'tipo_documento' => $limpio($this->tipo_documento),
            'numero_documento' => $limpio($this->numero_documento),
            // El gerente general no tiene sucursal: ve y opera en todas.
            'sucursal_id' => $this->input('rol') === self::ROL_GERENTE ? null : ($this->input('sucursal_id') ?: null),
        ]);
    }

    public function rules(): array
    {
        /** @var User|null $usuario */
        $usuario = $this->route('usuario');

        return [
            'name' => ['required', 'string', 'max:100'],
            'apellido' => ['nullable', 'string', 'max:100'],
            'username' => [
                'required', 'string', 'min:3', 'max:50', 'regex:/^[A-Z0-9._-]+$/',
                Rule::unique('users', 'username')->ignore($usuario?->id),
            ],
            'email' => ['nullable', 'email', 'max:255', Rule::unique('users', 'email')->ignore($usuario?->id)],
            'telefono' => ['nullable', 'string', 'max:20'],
            'direccion' => ['nullable', 'string', 'max:255'],
            'tipo_documento' => ['nullable', 'required_with:numero_documento', Rule::enum(TipoDocumentoIdentidad::class)],
            'numero_documento' => [
                'nullable', 'required_with:tipo_documento', 'string', 'max:20',
                Rule::unique('users', 'numero_documento')->ignore($usuario?->id),
            ],
            'rol' => ['required', 'string', Rule::in(Role::pluck('name')->all())],
            'sucursal_id' => [
                Rule::requiredIf($this->input('rol') !== self::ROL_GERENTE),
                'nullable', 'integer', Rule::exists('sucursales', 'id')->where('activo', true),
            ],
            'password' => [$usuario ? 'prohibited' : 'required', 'string', 'min:6', 'max:100'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $tipo = $this->input('tipo_documento');
                $numero = (string) $this->input('numero_documento');
                // Solo si es nuevo o cambió (no bloquear la edición de registros antiguos).
                $sinCambio = $this->route('usuario')?->numero_documento === $numero;
                if ($tipo === TipoDocumentoIdentidad::Dni->value && $numero !== '' && ! $sinCambio && ! preg_match('/^\d{8}$/', $numero)) {
                    $validator->errors()->add('numero_documento', 'El DNI debe tener 8 dígitos.');
                }
            },
        ];
    }

    public function messages(): array
    {
        return [
            'username.regex' => 'El usuario solo puede tener letras, números, punto, guion y guion bajo (sin espacios).',
            'username.unique' => 'Ese usuario ya existe.',
            'email.unique' => 'Ese correo ya lo usa otro trabajador.',
            'numero_documento.unique' => 'Ese documento ya está registrado en otro trabajador.',
            'sucursal_id.required' => 'Elige la sucursal donde trabaja.',
            'password.min' => 'La contraseña debe tener al menos 6 caracteres.',
        ];
    }
}
