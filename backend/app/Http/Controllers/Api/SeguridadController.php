<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\CatalogoPermisos;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/** Configuración > Seguridad: permisos de cada rol y sesiones activas. Solo el gerente. */
class SeguridadController extends Controller
{
    public function roles(): JsonResponse
    {
        $roles = Role::with('permissions:id,name')->whereIn('name', CatalogoPermisos::ROLES)->get()->keyBy('name');

        return response()->json(['data' => [
            'roles' => collect(CatalogoPermisos::ROLES)
                ->filter(fn (string $nombre) => $roles->has($nombre))
                ->map(fn (string $nombre) => $this->formatRol($roles[$nombre]))
                ->values(),
            'permisos' => collect(CatalogoPermisos::PERMISOS)
                ->map(fn (array $p, string $nombre) => ['nombre' => $nombre] + $p)
                ->values(),
        ]]);
    }

    public function actualizarRol(Request $request, string $rol): JsonResponse
    {
        $role = Role::with('permissions:id,name')->where('name', $rol)->whereIn('name', CatalogoPermisos::ROLES)->firstOrFail();

        if ($role->name === CatalogoPermisos::ROL_GERENTE) {
            throw ValidationException::withMessages(['permisos' => 'El gerente general siempre tiene todos los permisos.']);
        }

        $datos = $request->validate([
            'permisos' => ['present', 'array'],
            'permisos.*' => ['string', 'distinct', Rule::in(CatalogoPermisos::editables())],
        ], [
            'permisos.*.in' => 'El permiso :input no se puede asignar a este rol.',
        ]);

        // Se conservan los permisos que no están en el catálogo (aún sin uso) y los fijos.
        $fueraDelCatalogo = $role->permissions->pluck('name')
            ->reject(fn (string $p) => array_key_exists($p, CatalogoPermisos::PERMISOS));

        $role->syncPermissions(
            collect($datos['permisos'])->merge(CatalogoPermisos::siempre())->merge($fueraDelCatalogo)->unique()->values()->all()
        );
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return response()->json(['data' => $this->formatRol($role->load('permissions:id,name'))]);
    }

    public function sesiones(Request $request): JsonResponse
    {
        $tokens = PersonalAccessToken::where('tokenable_type', (new User)->getMorphClass())
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->orderByRaw('COALESCE(last_used_at, created_at) DESC')
            ->get();

        $usuarios = User::with(['roles:id,name', 'sucursal:id,nombre'])
            ->whereIn('id', $tokens->pluck('tokenable_id')->unique())
            ->get()
            ->keyBy('id');

        $actualId = $this->tokenActualId($request);

        return response()->json(['data' => $tokens
            ->filter(fn (PersonalAccessToken $t) => $usuarios->has($t->tokenable_id))
            ->map(function (PersonalAccessToken $t) use ($usuarios, $actualId) {
                $u = $usuarios[$t->tokenable_id];

                return [
                    'id' => $t->id,
                    'usuario' => [
                        'id' => $u->id,
                        'nombre' => trim($u->name.' '.$u->apellido),
                        'username' => $u->username,
                        'rol' => $u->roles->first()?->name,
                        'sucursal' => $u->sucursal?->nombre,
                    ],
                    'ip' => $t->ip,
                    'user_agent' => $t->user_agent,
                    'creada_en' => $t->created_at?->toIso8601String(),
                    'ultimo_uso_en' => ($t->last_used_at ?? $t->created_at)?->toIso8601String(),
                    'actual' => $t->id === $actualId,
                ];
            })
            ->values()]);
    }

    public function cerrarSesion(Request $request, int $sesion): JsonResponse
    {
        $token = PersonalAccessToken::where('tokenable_type', (new User)->getMorphClass())->findOrFail($sesion);

        if ($token->id === $this->tokenActualId($request)) {
            throw ValidationException::withMessages(['sesion' => 'Esta es tu sesión actual. Usa "Cerrar sesión" en tu menú.']);
        }

        $token->delete();

        return response()->json(['message' => 'Sesión cerrada.']);
    }

    /** @return array{nombre: string, permisos: list<string>, usuarios: int, editable: bool} */
    private function formatRol(Role $role): array
    {
        return [
            'nombre' => $role->name,
            'permisos' => $role->permissions->pluck('name')
                ->filter(fn (string $p) => array_key_exists($p, CatalogoPermisos::PERMISOS))
                ->values()
                ->all(),
            'usuarios' => User::role($role->name)->where('activo', true)->count(),
            'editable' => $role->name !== CatalogoPermisos::ROL_GERENTE,
        ];
    }

    private function tokenActualId(Request $request): ?int
    {
        $actual = $request->user()?->currentAccessToken();

        return $actual instanceof PersonalAccessToken ? $actual->id : null;
    }
}
