/** Rutas de la aplicación. Usar siempre estas constantes en vez de strings sueltos. */
export const PATHS = {
  root: "/",

  // Públicas
  login: "/login",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",

  // Privadas
  dashboard: "/dashboard",
  ventas: "/ventas",
  caja: "/caja",
  productos: "/productos",
  compras: "/compras",
  produccion: "/produccion",
  gastos: "/gastos",
  reportes: "/reportes",
  proveedores: "/proveedores",
  configuracion: "/configuracion",
  configuracionGeneral: "/configuracion/general",
  configuracionPersonal: "/configuracion/personal",
  configuracionSeguridad: "/configuracion/seguridad",
} as const
