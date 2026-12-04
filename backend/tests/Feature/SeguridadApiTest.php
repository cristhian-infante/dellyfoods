<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RolesPermisosSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class SeguridadApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private function usuario(string $username): User
    {
        return User::where('username', $username)->firstOrFail();
    }

    /** Ingresa por la API y devuelve el token en texto plano. */
    private function ingresar(string $username, string $navegador): string
    {
        $this->usuario($username)->forceFill(['password' => Hash::make('secreto1')])->save();

        return $this->withHeader('User-Agent', $navegador)
            ->postJson('/api/auth/login', ['username' => $username, 'password' => 'secreto1'])
            ->assertOk()
            ->json('token');
    }

    public function test_solo_el_gerente_entra_a_seguridad(): void
    {
        Sanctum::actingAs($this->usuario('MGONZALEZ')); // supervisor

        $this->getJson('/api/seguridad/roles')->assertForbidden();
        $this->putJson('/api/seguridad/roles/cajero', ['permisos' => []])->assertForbidden();
        $this->getJson('/api/seguridad/sesiones')->assertForbidden();
        $this->deleteJson('/api/seguridad/sesiones/1')->assertForbidden();
    }

    public function test_lista_roles_con_permisos_y_catalogo(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));

        $res = $this->getJson('/api/seguridad/roles')->assertOk();

        $this->assertSame(
            ['gerente_general', 'supervisor', 'cajero', 'vendedor', 'produccion'],
            $res->json('data.roles.*.nombre'),
        );
        $this->assertFalse($res->json('data.roles.0.editable'));
        $this->assertTrue($res->json('data.roles.2.editable'));
        $this->assertContains('caja.abrir', $res->json('data.roles.2.permisos'));
        $this->assertGreaterThanOrEqual(1, $res->json('data.roles.2.usuarios'));

        $permisos = collect($res->json('data.permisos'))->keyBy('nombre');
        $this->assertSame('siempre', $permisos['dashboard.ver']['bloqueo']);
        $this->assertSame('solo_gerente', $permisos['usuarios.gestionar']['bloqueo']);
        $this->assertFalse($permisos->has('traslados.gestionar')); // aún sin uso
    }

    public function test_edita_permisos_de_un_rol_y_aplica_de_inmediato(): void
    {
        Role::findByName('cajero')->givePermissionTo('traslados.gestionar'); // fuera del catálogo
        Sanctum::actingAs($this->usuario('CATARAMA'));

        $this->putJson('/api/seguridad/roles/cajero', ['permisos' => ['ventas.crear_pedido', 'ventas.cobrar', 'ventas.anular']])
            ->assertOk()
            ->assertJsonPath('data.nombre', 'cajero');

        $cajero = $this->usuario('LPEREZ');
        $this->assertTrue($cajero->hasPermissionTo('ventas.anular'));
        $this->assertFalse($cajero->hasPermissionTo('caja.abrir'));
        $this->assertTrue($cajero->hasPermissionTo('dashboard.ver'), 'el dashboard es fijo');
        $this->assertTrue($cajero->hasPermissionTo('traslados.gestionar'), 'no se tocan los permisos fuera del catálogo');

        // El backend ya lo aplica: sin caja.abrir no puede abrir caja.
        Sanctum::actingAs($cajero);
        $this->postJson('/api/caja/abrir', [])->assertForbidden();
    }

    public function test_no_se_asignan_permisos_bloqueados_ni_se_edita_al_gerente(): void
    {
        Sanctum::actingAs($this->usuario('CATARAMA'));

        $this->putJson('/api/seguridad/roles/supervisor', ['permisos' => ['usuarios.gestionar']])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('permisos.0');
        $this->putJson('/api/seguridad/roles/supervisor', ['permisos' => ['no.existe']])
            ->assertUnprocessable();
        $this->putJson('/api/seguridad/roles/gerente_general', ['permisos' => []])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('permisos');
        $this->putJson('/api/seguridad/roles/inventado', ['permisos' => []])->assertNotFound();

        $this->assertFalse($this->usuario('MGONZALEZ')->hasPermissionTo('usuarios.gestionar'));
    }

    public function test_volver_a_ejecutar_el_seeder_no_pisa_los_cambios(): void
    {
        Role::findByName('vendedor')->syncPermissions(['dashboard.ver', 'ventas.crear_pedido', 'ventas.cobrar']);
        Permission::findByName('clientes.gestionar')->delete(); // simula un permiso nuevo

        $this->seed(RolesPermisosSeeder::class);

        $vendedor = Role::findByName('vendedor');
        $this->assertTrue($vendedor->hasPermissionTo('ventas.cobrar'), 'se conserva lo editado');
        $this->assertFalse($vendedor->hasPermissionTo('inventario.ver'), 'no vuelve lo quitado');
        $this->assertTrue(Role::findByName('cajero')->hasPermissionTo('clientes.gestionar'), 'el permiso nuevo llega a su rol');
        $this->assertTrue(Role::findByName('gerente_general')->hasPermissionTo('clientes.gestionar'));
    }

    public function test_sesiones_activas_y_cierre_a_distancia(): void
    {
        $tokenCajero = $this->ingresar('LPEREZ', 'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0');
        $tokenGerente = $this->ingresar('CATARAMA', 'Mozilla/5.0 (Android 14) Chrome/130.0 Mobile');
        $this->app['auth']->forgetGuards();

        $sesiones = $this->withToken($tokenGerente)->getJson('/api/seguridad/sesiones')->assertOk()->json('data');

        $delCajero = collect($sesiones)->firstWhere('usuario.username', 'LPEREZ');
        $propia = collect($sesiones)->firstWhere('usuario.username', 'CATARAMA');
        $this->assertSame('cajero', $delCajero['usuario']['rol']);
        $this->assertStringContainsString('Windows', $delCajero['user_agent']);
        $this->assertNotNull($delCajero['ip']);
        $this->assertFalse($delCajero['actual']);
        $this->assertTrue($propia['actual']);

        // La propia no se cierra desde aquí.
        $this->withToken($tokenGerente)->deleteJson("/api/seguridad/sesiones/{$propia['id']}")
            ->assertUnprocessable();

        $this->withToken($tokenGerente)->deleteJson("/api/seguridad/sesiones/{$delCajero['id']}")->assertOk();
        $this->assertNull(PersonalAccessToken::find($delCajero['id']));

        $this->app['auth']->forgetGuards();
        $this->withToken($tokenCajero)->getJson('/api/auth/me')->assertUnauthorized();
    }
}
