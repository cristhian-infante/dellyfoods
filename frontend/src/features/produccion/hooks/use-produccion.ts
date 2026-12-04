import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { produccionesService, recetasService } from "@/features/produccion/api/produccion-service"
import type { ProduccionFiltros, ProduccionPayload, RecetaFiltros, RecetaPayload } from "@/features/produccion/types"
import { productosService } from "@/features/productos/api/productos-service"
import { productosKeys } from "@/features/productos/hooks/use-productos"

export const recetasKeys = {
  all: ["recetas"] as const,
  list: (filtros: RecetaFiltros) => [...recetasKeys.all, "list", filtros] as const,
}

export const produccionesKeys = {
  all: ["producciones"] as const,
  list: (filtros: ProduccionFiltros) => [...produccionesKeys.all, "list", filtros] as const,
  detail: (id: number) => [...produccionesKeys.all, "detail", id] as const,
}

export function useRecetas(filtros: RecetaFiltros, enabled = true) {
  return useQuery({
    queryKey: recetasKeys.list(filtros),
    queryFn: () => recetasService.list(filtros),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Recetas activas (para elegir al producir); pocas, se traen todas. */
export function useRecetasActivas() {
  return useQuery({
    queryKey: recetasKeys.list({ estado: "activos", per_page: 200 }),
    queryFn: () => recetasService.list({ estado: "activos", per_page: 200 }),
    select: (data) => data.data,
  })
}

export function useGuardarReceta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: RecetaPayload }) =>
      id ? recetasService.update(id, payload) : recetasService.create(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: recetasKeys.all }),
  })
}

export function useCambiarEstadoReceta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, activo }: { id: number; activo: boolean }) => recetasService.cambiarEstado(id, activo),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: recetasKeys.all }),
  })
}

export function useProducciones(filtros: ProduccionFiltros, enabled = true) {
  return useQuery({
    queryKey: produccionesKeys.list(filtros),
    queryFn: () => produccionesService.list(filtros),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useProduccion(id: number | null) {
  return useQuery({
    queryKey: produccionesKeys.detail(id ?? 0),
    queryFn: () => produccionesService.get(id!),
    enabled: id !== null,
  })
}

/** Completar o anular cambia el stock y el costo de los productos. */
function useInvalidar() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: produccionesKeys.all })
    queryClient.invalidateQueries({ queryKey: productosKeys.all })
    queryClient.invalidateQueries({ queryKey: recetasKeys.all }) // costo estimado
  }
}

/** Stock en la sucursal de los insumos de una orden (para mostrar cuánto queda). */
export function useStockInsumos(ids: number[], sucursalId: number | undefined) {
  const unicos = [...new Set(ids)].sort((a, b) => a - b)
  const filtros = { ids: unicos, sucursal_id: sucursalId, estado: "todos" as const, per_page: 100 }
  return useQuery({
    queryKey: productosKeys.list(filtros),
    queryFn: () => productosService.list(filtros),
    enabled: unicos.length > 0 && sucursalId !== undefined,
    placeholderData: keepPreviousData,
    select: (data) => new Map(data.data.map((p) => [p.id, p.stock ?? 0])),
  })
}

export function useGuardarProduccion() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: ProduccionPayload }) =>
      id ? produccionesService.update(id, payload) : produccionesService.create(payload),
    onSuccess: invalidar,
  })
}

export function useCompletarProduccion() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: ProduccionPayload }) =>
      produccionesService.completar(id, payload),
    onSuccess: invalidar,
  })
}

export function useAnularProduccion() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo: string }) => produccionesService.anular(id, motivo),
    onSuccess: invalidar,
  })
}
