import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { cajaService } from "@/features/caja/api/caja-service"
import type { AbrirCajaPayload, CerrarCajaPayload } from "@/features/caja/types"

export const cajaKeys = {
  all: ["caja"] as const,
  actual: (sucursalId?: number) => [...cajaKeys.all, "actual", sucursalId ?? null] as const,
  sesiones: (params: object) => [...cajaKeys.all, "sesiones", params] as const,
  sesion: (id: number) => [...cajaKeys.all, "sesion", id] as const,
}

/**
 * Caja abierta de la sucursal. `enabled` permite esperar a que el gerente elija sucursal.
 * Se refresca sola: los cobros de otros cajeros mueven el saldo.
 */
export function useCajaActual(sucursalId: number | undefined, enabled = true) {
  return useQuery({
    queryKey: cajaKeys.actual(sucursalId),
    queryFn: () => cajaService.actual(sucursalId),
    enabled,
    refetchInterval: 30_000,
  })
}

export function useSesionesCaja(params: { sucursal_id?: number; page?: number }, enabled = true) {
  return useQuery({
    queryKey: cajaKeys.sesiones(params),
    queryFn: () => cajaService.sesiones({ ...params, per_page: 15 }),
    enabled,
    placeholderData: keepPreviousData,
  })
}

export function useSesionCaja(id: number | null) {
  return useQuery({
    queryKey: cajaKeys.sesion(id ?? 0),
    queryFn: () => cajaService.sesion(id!),
    enabled: id !== null,
  })
}

export function useAbrirCaja() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: AbrirCajaPayload) => cajaService.abrir(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cajaKeys.all }),
  })
}

export function useCerrarCaja() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: CerrarCajaPayload }) => cajaService.cerrar(id, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cajaKeys.all }),
  })
}
