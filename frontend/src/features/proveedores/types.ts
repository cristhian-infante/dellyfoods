/** Tipos del módulo Proveedores. Reflejan ProveedorResource del backend. */
import type { EstadoFiltro } from "@/features/productos/types"
import type { TipoDocumento } from "@/features/ventas/types"

export interface Proveedor {
  id: number
  nombre: string
  tipo_documento: TipoDocumento | null
  numero_documento: string | null
  contacto: string | null
  telefono: string | null
  correo: string | null
  direccion: string | null
  activo: boolean
  compras_count?: number
}

export interface ProveedorFiltros {
  q?: string
  estado?: EstadoFiltro
  page?: number
  per_page?: number
}

export interface ProveedorPayload {
  nombre: string
  tipo_documento: TipoDocumento | null
  numero_documento: string | null
  contacto: string | null
  telefono: string | null
  correo: string | null
  direccion: string | null
}
