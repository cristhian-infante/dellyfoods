import { useCallback, useMemo } from "react"

import { useAuth } from "@/features/auth/hooks/use-auth"
import type { Permission, PermissionRequirement, Role } from "@/features/auth/permissions"

/**
 * Consultas de autorización en la UI.
 * Solo oculta o muestra elementos: la seguridad real la aplica el backend en cada endpoint.
 */
export function usePermissions() {
  const { user } = useAuth()

  const permissionSet = useMemo(() => new Set<string>(user?.permissions ?? []), [user])

  const can = useCallback(
    (permission: Permission) => permissionSet.has(permission),
    [permissionSet]
  )

  /** `true` si no hay requisito, o si el usuario tiene al menos uno de los permisos. */
  const canAccess = useCallback(
    (requirement: PermissionRequirement) => {
      if (!requirement) return true
      const list = typeof requirement === "string" ? [requirement] : requirement
      return list.some((permission) => permissionSet.has(permission))
    },
    [permissionSet]
  )

  const hasRole = useCallback((role: Role) => Boolean(user?.roles.includes(role)), [user])

  return { can, canAccess, hasRole }
}
