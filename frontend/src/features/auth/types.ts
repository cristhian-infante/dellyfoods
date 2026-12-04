import type { Permission, Role } from "@/features/auth/permissions"

export interface SucursalInfo {
  id: number
  codigo: string
  nombre: string
}

export interface AuthUser {
  id: number
  name: string
  apellido: string
  tipo_documento: string
  numero_documento: string
  email: string
  username: string
  telefono: string | null
  activo: boolean
  sucursal_id: number | null
  sucursal: SucursalInfo | null
  roles: Role[]
  permissions: Permission[]
}

export interface LoginPayload {
  username: string
  password: string
  device_name?: string
}

export interface LoginResponse {
  message: string
  token: string
  token_type: string
  user: AuthUser
}
