<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Roles y permisos del sistema. Idempotente: se puede volver a ejecutar para
 * agregar permisos nuevos sin duplicar (php artisan db:seed --class=RolesPermisosSeeder).
 */
class RolesPermisosSeeder extends Seeder
{
    private const PERMISOS = [
        'dashboard.ver',
        'reportes.ver_sucursal',
        'reportes.ver_todas_sucursales',
        'ventas.crear_pedido',
        'ventas.cobrar',
        'ventas.actualizar_codigo_operacion',
        'ventas.anular',
        'caja.abrir',
        'caja.cerrar',
        'caja.ver_sucursal',
        'caja.ver_todas_sucursales',
        'auditoria.editar_operacion_pasada',
        'produccion.gestionar',
        'inventario.ver',
        'inventario.ajustar',
        'compras.gestionar',
        'gastos.gestionar',
        'gastos.registrar', // solo registrar (cajero); gestionar incluye anular
        'usuarios.gestionar',
        'configuracion.gestionar',
        // Nuevos módulos
        'productos.gestionar',
        'clientes.gestionar',
        'traslados.gestionar',
    ];

    /** '*' = todos los permisos */
    private const ROLES = [
        'gerente_general' => '*',
        'supervisor' => [
            'dashboard.ver',
            'reportes.ver_sucursal',
            'ventas.crear_pedido',
            'ventas.cobrar',
            'ventas.actualizar_codigo_operacion',
            'ventas.anular',
            'caja.ver_sucursal',
            'produccion.gestionar',
            'inventario.ver',
            'inventario.ajustar',
            'compras.gestionar',
            'gastos.gestionar',
            'productos.gestionar',
            'clientes.gestionar',
            'traslados.gestionar',
        ],
        'cajero' => [
            'dashboard.ver',
            'ventas.crear_pedido',
            'ventas.cobrar',
            'ventas.actualizar_codigo_operacion',
            'caja.abrir',
            'caja.cerrar',
            'caja.ver_sucursal',
            'inventario.ver',
            'clientes.gestionar',
            'gastos.registrar',
        ],
        'vendedor' => [
            'dashboard.ver',
            'ventas.crear_pedido',
            'inventario.ver',
        ],
        'produccion' => [
            'dashboard.ver',
            'produccion.gestionar',
            'inventario.ver',
        ],
    ];

    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $nuevos = [];
        foreach (self::PERMISOS as $permiso) {
            if (Permission::findOrCreate($permiso, 'web')->wasRecentlyCreated) {
                $nuevos[] = $permiso;
            }
        }

        // DatabaseSeeder usa WithoutModelEvents, así que Spatie no limpia su caché solo.
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        // Los permisos de cada rol se editan en Configuración > Seguridad: al volver a
        // ejecutar el seeder no se pisan. Un rol nuevo recibe su lista completa; uno que
        // ya existe solo recibe los permisos recién creados que le corresponden.
        foreach (self::ROLES as $rol => $permisos) {
            $permisos = $permisos === '*' ? self::PERMISOS : $permisos;
            $role = Role::findOrCreate($rol, 'web');

            if ($role->wasRecentlyCreated) {
                $role->syncPermissions($permisos);
            } elseif ($rol === 'gerente_general') {
                $role->syncPermissions(self::PERMISOS); // Siempre todos.
            } elseif ($agregar = array_values(array_intersect($permisos, $nuevos))) {
                $role->givePermissionTo($agregar);
            }
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
