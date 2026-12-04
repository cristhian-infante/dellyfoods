import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { authService } from "@/features/auth/api/auth-service"
import { AuthContext, type AuthContextValue } from "@/features/auth/context/auth-context"
import { sessionStorageService } from "@/features/auth/lib/session-storage"
import type { AuthUser, LoginResponse } from "@/features/auth/types"
import { onUnauthorized } from "@/lib/http"

/**
 * Mantiene la sesión en memoria y en localStorage.
 * Se inicializa de forma síncrona desde localStorage (sin pantalla de carga) y luego
 * refresca el usuario con `/auth/me` para traer roles y permisos actualizados.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => sessionStorageService.getToken())
  const [user, setUser] = useState<AuthUser | null>(() => sessionStorageService.getUser())

  const queryClient = useQueryClient()

  const clearSession = useCallback(() => {
    sessionStorageService.clear()
    queryClient.clear() // los datos cacheados pertenecen al usuario que sale
    setToken(null)
    setUser(null)
  }, [queryClient])

  const setSession = useCallback((data: LoginResponse) => {
    sessionStorageService.save(data.token, data.user)
    setToken(data.token)
    setUser(data.user)
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch {
      // Si la API falla (token ya vencido, sin conexión) igual se cierra la sesión local.
    } finally {
      clearSession()
    }
  }, [clearSession])

  // Si cualquier petición devuelve 401, se cierra la sesión y las guardas redirigen a /login.
  useEffect(() => {
    onUnauthorized(clearSession)
    return () => onUnauthorized(null)
  }, [clearSession])

  // Refresca roles/permisos al cargar la app con una sesión guardada y cada vez que se
  // vuelve a la pestaña (el gerente pudo cambiar los permisos del rol en Seguridad).
  useEffect(() => {
    if (!token) return

    let cancelled = false
    const refrescar = () => {
      authService
        .me()
        .then((freshUser) => {
          if (cancelled) return
          sessionStorageService.saveUser(freshUser)
          // Sin cambios no se re-renderiza toda la app.
          setUser((prev) => (JSON.stringify(prev) === JSON.stringify(freshUser) ? prev : freshUser))
        })
        .catch(() => {
          // Un 401 ya lo maneja el interceptor; otros errores no deben expulsar al usuario.
        })
    }
    const alVolver = () => {
      if (document.visibilityState === "visible") refrescar()
    }

    refrescar()
    document.addEventListener("visibilitychange", alVolver)
    return () => {
      cancelled = true
      document.removeEventListener("visibilitychange", alVolver)
    }
  }, [token])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      setSession,
      logout,
    }),
    [user, token, setSession, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
