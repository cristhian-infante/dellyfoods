<?php

namespace App\Support;

/**
 * Permisos que el gerente puede ver y asignar en Configuración > Seguridad.
 * Los nombres los crea RolesPermisosSeeder; aquí van su grupo, texto y bloqueo.
 * Un permiso del seeder que no está aquí (aún sin uso) no se muestra ni se toca.
 */
final class CatalogoPermisos
{
    public const ROL_GERENTE = 'gerente_general';

    /** Orden en que se muestran los roles. */
    public const ROLES = ['gerente_general', 'supervisor', 'cajero', 'vendedor', 'produccion'];

    /** Lo tienen todos los roles: el Dashboard es la pantalla de inicio. */
    public const SIEMPRE = 'siempre';

    /** Solo el gerente: dan acceso a todas las sucursales o a la administración. */
    public const SOLO_GERENTE = 'solo_gerente';

    /** @var array<string, array{grupo: string, etiqueta: string, bloqueo: ?string}> */
    public const PERMISOS = [
        'dashboard.ver' => ['grupo' => 'General', 'etiqueta' => 'Ver el dashboard', 'bloqueo' => self::SIEMPRE],

        'ventas.crear_pedido' => ['grupo' => 'Ventas', 'etiqueta' => 'Armar pedidos en el punto de venta', 'bloqueo' => null],
        'ventas.cobrar' => ['grupo' => 'Ventas', 'etiqueta' => 'Cobrar pedidos y emitir comprobantes', 'bloqueo' => null],
        'ventas.actualizar_codigo_operacion' => ['grupo' => 'Ventas', 'etiqueta' => 'Corregir el código de operación de un pago', 'bloqueo' => null],
        'ventas.anular' => ['grupo' => 'Ventas', 'etiqueta' => 'Anular ventas', 'bloqueo' => null],
        'clientes.gestionar' => ['grupo' => 'Ventas', 'etiqueta' => 'Crear y editar clientes', 'bloqueo' => null],

        'caja.abrir' => ['grupo' => 'Caja', 'etiqueta' => 'Abrir caja', 'bloqueo' => null],
        'caja.cerrar' => ['grupo' => 'Caja', 'etiqueta' => 'Cerrar caja', 'bloqueo' => null],
        'caja.ver_sucursal' => ['grupo' => 'Caja', 'etiqueta' => 'Ver las cajas de su sucursal', 'bloqueo' => null],
        'caja.ver_todas_sucursales' => ['grupo' => 'Caja', 'etiqueta' => 'Ver las cajas de todas las sucursales', 'bloqueo' => self::SOLO_GERENTE],

        'inventario.ver' => ['grupo' => 'Productos e inventario', 'etiqueta' => 'Ver productos y stock', 'bloqueo' => null],
        'inventario.ajustar' => ['grupo' => 'Productos e inventario', 'etiqueta' => 'Ajustar stock', 'bloqueo' => null],
        'productos.gestionar' => ['grupo' => 'Productos e inventario', 'etiqueta' => 'Crear y editar productos y categorías', 'bloqueo' => null],

        'compras.gestionar' => ['grupo' => 'Compras y producción', 'etiqueta' => 'Registrar compras y proveedores', 'bloqueo' => null],
        'produccion.gestionar' => ['grupo' => 'Compras y producción', 'etiqueta' => 'Recetas y órdenes de producción', 'bloqueo' => null],

        'gastos.registrar' => ['grupo' => 'Gastos', 'etiqueta' => 'Registrar gastos', 'bloqueo' => null],
        'gastos.gestionar' => ['grupo' => 'Gastos', 'etiqueta' => 'Registrar, editar y anular gastos', 'bloqueo' => null],

        'reportes.ver_sucursal' => ['grupo' => 'Reportes', 'etiqueta' => 'Ver reportes de su sucursal', 'bloqueo' => null],
        'reportes.ver_todas_sucursales' => ['grupo' => 'Reportes', 'etiqueta' => 'Ver reportes de todas las sucursales', 'bloqueo' => self::SOLO_GERENTE],

        'usuarios.gestionar' => ['grupo' => 'Administración', 'etiqueta' => 'Gestionar trabajadores', 'bloqueo' => self::SOLO_GERENTE],
        'configuracion.gestionar' => ['grupo' => 'Administración', 'etiqueta' => 'Configuración de la empresa, sucursales y seguridad', 'bloqueo' => self::SOLO_GERENTE],
    ];

    /** @return list<string> */
    public static function editables(): array
    {
        return array_keys(array_filter(self::PERMISOS, fn (array $p) => $p['bloqueo'] === null));
    }

    /** @return list<string> */
    public static function siempre(): array
    {
        return array_keys(array_filter(self::PERMISOS, fn (array $p) => $p['bloqueo'] === self::SIEMPRE));
    }
}
