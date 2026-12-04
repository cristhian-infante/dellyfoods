import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { trabajadoresService } from "@/features/trabajadores/api/trabajadores-service"
import type { TrabajadorFiltros, TrabajadorPayload } from "@/features/trabajadores/types"

export const trabajadoresKeys = {
  all: ["trabajadores"] as const,
  list: (filtros: TrabajadorFiltros) => [...trabajadoresKeys.all, "list", filtros] as const,
}

export function useTrabajadores(filtros: TrabajadorFiltros) {
  return useQuery({
    queryKey: trabajadoresKeys.list(filtros),
    queryFn: () => trabajadoresService.list(filtros),
    placeholderData: keepPreviousData,
  })
}

export function useGuardarTrabajador() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: TrabajadorPayload }) =>
      id ? trabajadoresService.update(id, payload) : trabajadoresService.create(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: trabajadoresKeys.all }),
  })
}

export function useCambiarEstadoTrabajador() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, activo }: { id: number; activo: boolean }) => trabajadoresService.cambiarEstado(id, activo),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: trabajadoresKeys.all }),
  })
}

export function useRestablecerPassword() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, password }: { id: number; password: string }) =>
      trabajadoresService.restablecerPassword(id, password),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: trabajadoresKeys.all }),
  })
}
