/** Tipos del módulo Trabajadores. Reflejan UsuarioResource del backend. */
import type { Role } from "@/features/auth/permissions"
import type { EstadoFiltro } from "@/features/productos/types"
import type { TipoDocumento } from "@/features/ventas/types"

export interface Trabajador {
  id: number
  name: string
  apellido: string | null
  nombre_completo: string
  username: string
  email: string | null
  telefono: string | null
  direccion: string | null
  tipo_documento: TipoDocumento | null
  numero_documento: string | null
  rol: Role | null
  sucursal_id: number | null
  sucursal: { id: number; nombre: string } | null
  activo: boolean
  /** Último uso de cualquiera de sus sesiones; null si nunca ingresó. */
  ultimo_acceso: string | null
  /** Es el usuario que está mirando la pantalla. */
  es_yo: boolean
  creado_en: string | null
}

export interface TrabajadorFiltros {
  q?: string
  rol?: Role
  sucursal_id?: number
  estado?: EstadoFiltro
  page?: number
  per_page?: number
}

export interface TrabajadorPayload {
  name: string
  apellido: string | null
  username: string
  email: string | null
  telefono: string | null
  direccion: string | null
  tipo_documento: TipoDocumento | null
  numero_documento: string | null
  rol: Role
  sucursal_id: number | null
  /** Solo al crear. */
  password?: string
}
