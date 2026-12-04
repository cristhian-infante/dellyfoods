import { useCallback } from "react"
import { useSearchParams } from "react-router-dom"

import { useAuth } from "@/features/auth/hooks/use-auth"
import { useSucursales } from "@/features/productos/hooks/use-productos"

/**
 * Sucursal sobre la que se opera en Caja y Ventas.
 * - Usuario con sucursal asignada: siempre la suya (el backend la fuerza igual).
 * - Gerente (todas las sucursales): la elige; se guarda en la URL (`?sucursal=`)
 *   y por defecto es la primera sucursal activa.
 */
export function useSucursalTrabajo() {
  const { user } = useAuth()
  const accedeATodas = user?.sucursal_id == null
  const sucursales = useSucursales()
  const [searchParams, setSearchParams] = useSearchParams()

  const activas = (sucursales.data ?? []).filter((s) => s.activo)
  const elegida = Number(searchParams.get("sucursal"))
  const sucursalId = accedeATodas
    ? (activas.find((s) => s.id === elegida) ?? activas[0])?.id
    : (user?.sucursal_id ?? undefined)

  const setSucursalId = useCallback(
    (id: number) =>
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set("sucursal", String(id))
          return next
        },
        { replace: true }
      ),
    [setSearchParams]
  )

  return {
    accedeATodas,
    sucursales: activas,
    sucursalId,
    /** Solo para el gerente: el id que se envía a la API. */
    sucursalParam: accedeATodas ? sucursalId : undefined,
    setSucursalId,
    isPending: accedeATodas && sucursales.isPending,
  }
}
