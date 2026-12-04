import type { ReactNode } from "react"

import { usePermissions } from "@/features/auth/hooks/use-permissions"
import type { PermissionRequirement } from "@/features/auth/permissions"

interface CanProps {
  /** Permiso requerido, o lista donde basta con tener cualquiera. */
  permission: PermissionRequirement
  children: ReactNode
  /** Qué mostrar si no tiene permiso (por defecto, nada). */
  fallback?: ReactNode
}

/**
 * Muestra su contenido solo si el usuario tiene el permiso.
 * @example <Can permission={PERMISSIONS.ventasAnular}><Button>Anular</Button></Can>
 */
export function Can({ permission, children, fallback = null }: CanProps) {
  const { canAccess } = usePermissions()
  return canAccess(permission) ? children : fallback
}
