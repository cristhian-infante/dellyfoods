<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\UsuarioRequest;
use App\Http\Resources\UsuarioResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Trabajadores (usuarios del sistema). Solo el gerente general (usuarios.gestionar).
 * No se eliminan: se desactivan (tienen ventas, cajas, etc. a su nombre).
 */
class UsuarioController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $filtros = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'rol' => ['nullable', 'string', 'max:50'],
            'sucursal_id' => ['nullable', 'integer'],
            'estado' => ['nullable', 'in:activos,inactivos,todos'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $q = trim((string) ($filtros['q'] ?? ''));

        $usuarios = User::query()
            ->with(['sucursal:id,nombre', 'roles:id,name'])
            ->when($q !== '', fn ($query) => $query->where(fn ($sub) => $sub
                ->whereLike('name', "%{$q}%")
                ->orWhereLike('apellido', "%{$q}%")
                ->orWhereLike('username', "%{$q}%")
                ->orWhereLike('numero_documento', "%{$q}%")))
            ->when($filtros['rol'] ?? null, fn ($query, $rol) => $query->role($rol))
            ->when($filtros['sucursal_id'] ?? null, fn ($query, $id) => $query->where('sucursal_id', $id))
            ->when(
                $filtros['estado'] ?? 'activos',
                fn ($query, $estado) => match ($estado) {
                    'activos' => $query->where('activo', true),
                    'inactivos' => $query->where('activo', false),
                    default => $query,
                }
            )
            ->orderBy('name')
            ->orderBy('apellido')
            ->paginate($filtros['per_page'] ?? 20)
            ->withQueryString();

        return UsuarioResource::collection($usuarios);
    }

    public function store(UsuarioRequest $request): JsonResponse
    {
        $datos = $request->validated();

        $usuario = DB::transaction(function () use ($datos) {
            $usuario = User::create([...$this->campos($datos), 'password' => $datos['password'], 'activo' => true]);
            $usuario->syncRoles([$datos['rol']]);

            return $usuario;
        });

        return (new UsuarioResource($this->cargar($usuario)))->response()->setStatusCode(201);
    }

    public function update(UsuarioRequest $request, User $usuario): UsuarioResource
    {
        $datos = $request->validated();
        $rolActual = $usuario->getRoleNames()->first();

        if ($usuario->is($request->user()) && ($datos['rol'] !== $rolActual || ! $this->mismaSucursal($datos['sucursal_id'] ?? null, $usuario->sucursal_id))) {
            throw ValidationException::withMessages([
                'rol' => 'No puedes cambiar tu propio rol ni tu sucursal (perderías el acceso). Pídeselo a otro gerente.',
            ]);
        }
        if ($rolActual === UsuarioRequest::ROL_GERENTE && $datos['rol'] !== UsuarioRequest::ROL_GERENTE) {
            $this->exigirOtroGerenteActivo($usuario);
        }

        DB::transaction(function () use ($usuario, $datos, $rolActual) {
            $cambiaAcceso = $datos['rol'] !== $rolActual || ! $this->mismaSucursal($datos['sucursal_id'] ?? null, $usuario->sucursal_id);
            $usuario->update($this->campos($datos));
            if ($datos['rol'] !== $rolActual) {
                $usuario->syncRoles([$datos['rol']]);
            }
            if ($cambiaAcceso) {
                // Que vuelva a ingresar para cargar su nuevo rol o sucursal.
                $usuario->tokens()->delete();
            }
        });

        return new UsuarioResource($this->cargar($usuario));
    }

    public function cambiarEstado(Request $request, User $usuario): UsuarioResource
    {
        $datos = $request->validate(['activo' => ['required', 'boolean']]);
        $activo = (bool) $datos['activo'];

        if (! $activo) {
            if ($usuario->is($request->user())) {
                throw ValidationException::withMessages(['activo' => 'No puedes desactivar tu propio usuario.']);
            }
            if ($usuario->hasRole(UsuarioRequest::ROL_GERENTE)) {
                $this->exigirOtroGerenteActivo($usuario, 'activo');
            }
        }

        DB::transaction(function () use ($usuario, $activo) {
            $usuario->update(['activo' => $activo]);
            if (! $activo) {
                $usuario->tokens()->delete(); // Se cierra su sesión de inmediato.
            }
        });

        return new UsuarioResource($this->cargar($usuario));
    }

    /** El gerente pone una contraseña nueva y se la comunica al trabajador. */
    public function restablecerPassword(Request $request, User $usuario): UsuarioResource
    {
        $datos = $request->validate(
            ['password' => ['required', 'string', 'min:6', 'max:100']],
            ['password.min' => 'La contraseña debe tener al menos 6 caracteres.'],
        );
        $tokenActual = $request->user()->currentAccessToken();

        DB::transaction(function () use ($usuario, $datos, $tokenActual) {
            $usuario->update(['password' => $datos['password']]);
            // Cierra sus sesiones abiertas (salvo la tuya si cambias la tuya).
            $usuario->tokens()
                ->when($tokenActual && $tokenActual->tokenable_id === $usuario->id, fn ($q) => $q->whereKeyNot($tokenActual->getKey()))
                ->delete();
        });

        return new UsuarioResource($this->cargar($usuario));
    }

    /** @param array<string, mixed> $datos */
    private function campos(array $datos): array
    {
        return collect($datos)->only([
            'name', 'apellido', 'username', 'email', 'telefono', 'direccion',
            'tipo_documento', 'numero_documento', 'sucursal_id',
        ])->all();
    }

    /** Siempre debe quedar al menos un gerente general activo (si no, nadie podría administrar). */
    private function exigirOtroGerenteActivo(User $usuario, string $campo = 'rol'): void
    {
        $otros = User::role(UsuarioRequest::ROL_GERENTE)
            ->where('activo', true)
            ->whereKeyNot($usuario->id)
            ->exists();

        if (! $otros) {
            throw ValidationException::withMessages([$campo => 'Debe quedar al menos un gerente general activo.']);
        }
    }

    private function mismaSucursal(mixed $a, mixed $b): bool
    {
        return ($a === null ? null : (int) $a) === ($b === null ? null : (int) $b);
    }

    private function cargar(User $usuario): User
    {
        return $usuario->load(['sucursal:id,nombre', 'roles:id,name']);
    }
}
