<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'username' => ['required', 'string'],
            'password' => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ]);

        // Normalizamos para que funcione tanto si escriben "lperez" como "LPEREZ"
        $username = trim($credentials['username']);

        /** @var User|null $user */
        $user = User::with('sucursal:id,codigo,nombre,activo')
            ->whereRaw('LOWER(username) = LOWER(?)', [$username])
            ->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'username' => ['Las credenciales ingresadas no son correctas.'],
            ]);
        }

        if (! $user->activo) {
            return response()->json([
                'message' => 'Tu usuario se encuentra inactivo. Contacta al administrador.',
            ], 403);
        }

        // Si el usuario tiene sucursal asignada y está inactiva, bloquea el acceso
        if ($user->sucursal_id && $user->sucursal && ! $user->sucursal->activo) {
            return response()->json([
                'message' => 'La sucursal asignada a tu usuario se encuentra inactiva.',
            ], 403);
        }

        $deviceName = $credentials['device_name'] ?? 'react-web';
        $nuevo = $user->createToken($deviceName);
        // Para Configuración > Seguridad > Sesiones activas.
        $nuevo->accessToken->forceFill([
            'ip' => $request->ip(),
            'user_agent' => Str::limit((string) $request->userAgent(), 255, ''),
        ])->save();
        $token = $nuevo->plainTextToken;
        // Sin tocar updated_at: es un dato de auditoría, no una edición del trabajador.
        $user->timestamps = false;
        $user->forceFill(['ultimo_ingreso_en' => now()])->save();
        $user->timestamps = true;

        return response()->json([
            'message' => 'Inicio de sesión exitoso.',
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => $this->formatUser($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user()->load('sucursal:id,codigo,nombre,activo');

        return response()->json([
            'user' => $this->formatUser($user),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Sesión cerrada correctamente.',
        ]);
    }

    private function formatUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'apellido' => $user->apellido,
            'tipo_documento' => $user->tipo_documento,
            'numero_documento' => $user->numero_documento,
            'email' => $user->email,
            'username' => $user->username,
            'telefono' => $user->telefono,
            'activo' => (bool) $user->activo,
            'sucursal_id' => $user->sucursal_id,
            'sucursal' => $user->sucursal ? [
                'id' => $user->sucursal->id,
                'codigo' => $user->sucursal->codigo,
                'nombre' => $user->sucursal->nombre,
            ] : null,
            'roles' => $user->getRoleNames()->values(),
            'permissions' => $user->getAllPermissions()->pluck('name')->values(),
        ];
    }
}
