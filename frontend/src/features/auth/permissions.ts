/**
 * Permisos y roles definidos en el backend (database/seeders/RolesPermisosSeeder.php).
 * Mantener sincronizado: si se agrega un permiso allá, agregarlo aquí.
 */
export const PERMISSIONS = {
  dashboardVer: "dashboard.ver",
  reportesVerSucursal: "reportes.ver_sucursal",
  reportesVerTodas: "reportes.ver_todas_sucursales",
  ventasCrearPedido: "ventas.crear_pedido",
  ventasCobrar: "ventas.cobrar",
  ventasActualizarCodigoOperacion: "ventas.actualizar_codigo_operacion",
  ventasAnular: "ventas.anular",
  cajaAbrir: "caja.abrir",
  cajaCerrar: "caja.cerrar",
  cajaVerSucursal: "caja.ver_sucursal",
  cajaVerTodas: "caja.ver_todas_sucursales",
  auditoriaEditarOperacionPasada: "auditoria.editar_operacion_pasada",
  produccionGestionar: "produccion.gestionar",
  inventarioVer: "inventario.ver",
  inventarioAjustar: "inventario.ajustar",
  comprasGestionar: "compras.gestionar",
  gastosGestionar: "gastos.gestionar",
  gastosRegistrar: "gastos.registrar",
  usuariosGestionar: "usuarios.gestionar",
  configuracionGestionar: "configuracion.gestionar",
  productosGestionar: "productos.gestionar",
  clientesGestionar: "clientes.gestionar",
  trasladosGestionar: "traslados.gestionar",
} as const

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS]

export const ROLES = {
  gerenteGeneral: "gerente_general",
  supervisor: "supervisor",
  cajero: "cajero",
  vendedor: "vendedor",
  produccion: "produccion",
} as const

export type Role = (typeof ROLES)[keyof typeof ROLES]

/**
 * Requisito de acceso: un permiso, o una lista donde basta con tener cualquiera.
 * `undefined` = cualquier usuario autenticado.
 */
export type PermissionRequirement = Permission | readonly Permission[] | undefined
