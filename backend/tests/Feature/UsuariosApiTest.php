<?php

namespace Tests\Feature;

use App\Models\Sucursal;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UsuariosApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private function usuario(string $username): User
    {
        return User::where('username', $username)->firstOrFail();
    }

    /** @param array<string, mixed> $cambios */
    private function datos(array $cambios = []): array
    {
        return $cambios + [
            'name' => 'Rosa',
            'apellido' => 'Quispe Mamani',
            'username' => 'rquispe',
            'password' => 'secreto1',
            'rol' => 'cajero',
            'sucursal_id' => Sucursal::where('codigo', 'SUC-01')->value('id'),
            'tipo_documento' => 'dni',
            'numero_documento' => '45678912',
        ];
    }

    public function test_solo_el_gerente_gestiona_trabajadores(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ')); // supervisor
        $this->getJson('/api/usuarios')->assertForbidden();
        $this->postJson('/api/usuarios', $this->datos())->assertForbidden();

        Sanctum::actingAs($this->usuario('CATARAMA'));
        $this->getJson('/api/usuarios')->assertOk()->assertJsonPath('data.0.rol', fn ($r) => is_string($r));
    }

    public function test_alta_sin_correo_y_el_trabajador_puede_ingresar(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));
        $this->postJson('/api/usuarios', $this->datos())
            ->assertCreated()
            ->assertJsonPath('data.username', 'RQUISPE')
            ->assertJsonPath('data.email', null)
            ->assertJsonPath('data.rol', 'cajero')
            ->assertJsonPath('data.activo', true)
            ->assertJsonPath('data.ultimo_acceso', null);

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/auth/login', ['username' => 'rquispe', 'password' => 'secreto1'])
            ->assertOk()
            ->assertJsonPath('user.roles.0', 'cajero');

        // El último ingreso queda registrado (y se mantiene aunque cierre sesión).
        $this->assertNotNull(User::where('username', 'RQUISPE')->value('ultimo_ingreso_en'));
    }

    public function test_validaciones(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));

        $this->postJson('/api/usuarios', $this->datos([
            'username' => 'LPEREZ',          // ya existe
            'numero_documento' => '123',     // DNI de 8 dígitos
            'password' => '123',             // mínimo 6
            'sucursal_id' => null,           // cajero necesita sucursal
            'rol' => 'cajero',
        ]))->assertUnprocessable()
            ->assertJsonValidationErrors(['username', 'numero_documento', 'password', 'sucursal_id']);

        $this->postJson('/api/usuarios', $this->datos(['username' => 'con espacio', 'rol' => 'rey']))
            ->assertUnprocessable()->assertJsonValidationErrors(['username', 'rol']);

        // El gerente general no lleva sucursal aunque la envíen.
        $this->postJson('/api/usuarios', $this->datos(['rol' => 'gerente_general', 'username' => 'gerente2']))
            ->assertCreated()->assertJsonPath('data.sucursal_id', null);
    }

    public function test_editar_rol_y_sucursal_cierra_sus_sesiones(): void
    {
        $cajero = $this->usuario('LPEREZ');
        $cajero->createToken('caja');
        $suc02 = Sucursal::where('codigo', 'SUC-02')->value('id');

        Sanctum::actingAs($this->usuario('CATARAMA'));
        $this->putJson("/api/usuarios/{$cajero->id}", [
            'name' => $cajero->name,
            'apellido' => $cajero->apellido,
            'username' => $cajero->username,
            'email' => $cajero->email,
            'tipo_documento' => $cajero->tipo_documento,
            'numero_documento' => $cajero->numero_documento, // DNI antiguo de 9 dígitos: no se bloquea
            'rol' => 'supervisor',
            'sucursal_id' => $suc02,
        ])->assertOk()
            ->assertJsonPath('data.rol', 'supervisor')
            ->assertJsonPath('data.sucursal.id', $suc02);

        $this->assertSame(0, $cajero->tokens()->count());

        // La contraseña no se cambia al editar.
        $this->putJson("/api/usuarios/{$cajero->id}", ['password' => 'x'] + [
            'name' => 'Luis', 'username' => 'LPEREZ', 'rol' => 'cajero', 'sucursal_id' => $suc02,
        ])->assertUnprocessable()->assertJsonValidationErrors('password');
    }

    public function test_el_gerente_no_se_bloquea_a_si_mismo_y_siempre_queda_uno(): void
    {
        $gerente = $this->usuario('CATARAMA');
        Sanctum::actingAs($gerente);

        $this->patchJson("/api/usuarios/{$gerente->id}/estado", ['activo' => false])
            ->assertUnprocessable()->assertJsonValidationErrors('activo');
        $this->putJson("/api/usuarios/{$gerente->id}", [
            'name' => $gerente->name, 'username' => $gerente->username, 'rol' => 'supervisor',
            'sucursal_id' => Sucursal::value('id'),
        ])->assertUnprocessable()->assertJsonValidationErrors('rol');

        // Otro gerente sí puede quitarle el rol… salvo que sea el último activo.
        $otro = $this->postJson('/api/usuarios', $this->datos(['rol' => 'gerente_general', 'username' => 'gerente2']))
            ->json('data.id');
        Sanctum::actingAs(User::findOrFail($otro));
        $this->patchJson("/api/usuarios/{$gerente->id}/estado", ['activo' => false])->assertOk();
        Sanctum::actingAs($gerente->fresh());
        // CATARAMA ahora inactivo; gerente2 es el único activo: no se puede desactivar.
        $this->patchJson("/api/usuarios/{$otro}/estado", ['activo' => false])
            ->assertUnprocessable()->assertJsonValidationErrors('activo');
    }

    public function test_desactivar_cierra_la_sesion_y_bloquea_el_ingreso(): void
    {
        $vendedor = $this->usuario('AVENDEDORA');
        $vendedor->createToken('pos');

        Sanctum::actingAs($this->usuario('CATARAMA'));
        $this->patchJson("/api/usuarios/{$vendedor->id}/estado", ['activo' => false])
            ->assertOk()->assertJsonPath('data.activo', false);
        $this->assertSame(0, $vendedor->tokens()->count());

        $this->getJson('/api/usuarios')->assertJsonMissing(['username' => 'AVENDEDORA']);
        $this->getJson('/api/usuarios?estado=inactivos')->assertJsonFragment(['username' => 'AVENDEDORA']);
    }

    public function test_restablecer_contrasena(): void
    {
        $vendedor = $this->usuario('AVENDEDORA');
        $vendedor->createToken('pos');

        Sanctum::actingAs($this->usuario('CATARAMA'));
        $this->postJson("/api/usuarios/{$vendedor->id}/password", ['password' => '12'])
            ->assertUnprocessable()->assertJsonValidationErrors('password');
        $this->postJson("/api/usuarios/{$vendedor->id}/password", ['password' => 'nueva123'])->assertOk();
        $this->assertSame(0, $vendedor->tokens()->count());

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/auth/login', ['username' => 'AVENDEDORA', 'password' => 'nueva123'])->assertOk();
    }
}
