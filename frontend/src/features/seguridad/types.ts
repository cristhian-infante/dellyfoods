/** Respuestas de /api/seguridad (SeguridadController y CatalogoPermisos del backend). */
import type { Permission, Role } from "@/features/auth/permissions"

/** `siempre`: lo tienen todos los roles. `solo_gerente`: no se asigna a otros roles. */
export type BloqueoPermiso = "siempre" | "solo_gerente" | null

export interface PermisoCatalogo {
  nombre: Permission
  grupo: string
  etiqueta: string
  bloqueo: BloqueoPermiso
}

export interface RolPermisos {
  nombre: Role
  permisos: Permission[]
  /** Trabajadores activos con este rol. */
  usuarios: number
  /** El gerente general no se edita: siempre tiene todo. */
  editable: boolean
}

export interface RolesYPermisos {
  roles: RolPermisos[]
  permisos: PermisoCatalogo[]
}

export interface SesionActiva {
  id: number
  usuario: {
    id: number
    nombre: string
    username: string
    rol: Role | null
    sucursal: string | null
  }
  /** null en sesiones abiertas antes de registrar el dispositivo. */
  ip: string | null
  user_agent: string | null
  creada_en: string | null
  ultimo_uso_en: string | null
  /** La sesión desde la que se está mirando. */
  actual: boolean
}
