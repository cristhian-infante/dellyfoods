import { Navigate, Outlet, useLocation } from "react-router-dom"

import { useAuth } from "@/features/auth/hooks/use-auth"
import { usePermissions } from "@/features/auth/hooks/use-permissions"
import type { PermissionRequirement } from "@/features/auth/permissions"
import ForbiddenPage from "@/features/errores/pages/forbidden-page"
import { PATHS } from "@/routes/paths"

/** Exige sesión. Guarda la ruta pedida para volver a ella después del login. */
export function ProtectedRoute() {
  const { isAuthenticated } = useAuth()
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to={PATHS.login} replace state={{ from: location }} />
  }

  return <Outlet />
}

/** Rutas solo para invitados (login, recuperar contraseña). */
export function PublicRoute() {
  const { isAuthenticated } = useAuth()

  if (isAuthenticated) {
    return <Navigate to={PATHS.dashboard} replace />
  }

  return <Outlet />
}

/** Exige un permiso (o cualquiera de una lista); si no lo tiene muestra la página 403. */
export function RequirePermission({ permission }: { permission: PermissionRequirement }) {
  const { canAccess } = usePermissions()

  if (!canAccess(permission)) {
    return <ForbiddenPage />
  }

  return <Outlet />
}
