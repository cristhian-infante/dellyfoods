import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { proveedoresService } from "@/features/proveedores/api/proveedores-service"
import type { ProveedorFiltros, ProveedorPayload } from "@/features/proveedores/types"

export const proveedoresKeys = {
  all: ["proveedores"] as const,
  list: (filtros: ProveedorFiltros) => [...proveedoresKeys.all, "list", filtros] as const,
}

export function useProveedores(filtros: ProveedorFiltros) {
  return useQuery({
    queryKey: proveedoresKeys.list(filtros),
    queryFn: () => proveedoresService.list(filtros),
    placeholderData: keepPreviousData,
  })
}

/** Todos los activos, para el selector de la compra. */
export function useProveedoresActivos() {
  return useQuery({
    queryKey: proveedoresKeys.list({ estado: "activos", per_page: 100 }),
    queryFn: () => proveedoresService.list({ estado: "activos", per_page: 100 }),
    staleTime: 5 * 60_000,
    select: (r) => r.data,
  })
}

export function useGuardarProveedor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: ProveedorPayload }) =>
      id ? proveedoresService.update(id, payload) : proveedoresService.create(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: proveedoresKeys.all }),
  })
}

export function useCambiarEstadoProveedor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, activo }: { id: number; activo: boolean }) => proveedoresService.cambiarEstado(id, activo),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: proveedoresKeys.all }),
  })
}
