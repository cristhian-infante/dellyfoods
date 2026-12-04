/** Datos del emisor (EmpresaController). Se imprimen en los comprobantes. */
export interface Empresa {
  ruc: string
  razon_social: string
  nombre_comercial: string | null
  direccion_fiscal: string | null
  telefono: string | null
  correo: string | null
  mensaje_comprobante: string | null
}

export type EmpresaPayload = Empresa

/** Datos editables de una sucursal (el código es fijo). */
export interface SucursalPayload {
  nombre: string
  direccion: string | null
  telefono: string | null
}
