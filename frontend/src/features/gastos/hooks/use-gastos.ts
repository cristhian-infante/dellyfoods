import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { gastosService } from "@/features/gastos/api/gastos-service"
import type { GastoFiltros, GastoPayload } from "@/features/gastos/types"

export const gastosKeys = {
  all: ["gastos"] as const,
  list: (filtros: GastoFiltros) => [...gastosKeys.all, "list", filtros] as const,
}

export function useGastos(filtros: GastoFiltros, enabled = true) {
  return useQuery({
    queryKey: gastosKeys.list(filtros),
    queryFn: () => gastosService.list(filtros),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Un gasto puede mover la caja (si se pagó desde ella). */
function useInvalidar() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: gastosKeys.all })
    queryClient.invalidateQueries({ queryKey: ["caja"] })
  }
}

export function useRegistrarGasto() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: (payload: GastoPayload) => gastosService.create(payload),
    onSuccess: invalidar,
  })
}

export function useAnularGasto() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo: string }) => gastosService.anular(id, motivo),
    onSuccess: invalidar,
  })
}
