import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { cajaKeys } from "@/features/caja/hooks/use-caja"
import { productosKeys } from "@/features/productos/hooks/use-productos"
import { ventasService } from "@/features/ventas/api/ventas-service"
import type { CobroPayload, PedidoPayload, VentaFiltros } from "@/features/ventas/types"

export const ventasKeys = {
  all: ["ventas"] as const,
  list: (filtros: VentaFiltros) => [...ventasKeys.all, "list", filtros] as const,
  detail: (id: number) => [...ventasKeys.all, "detail", id] as const,
  clientes: (q: string) => ["clientes", q] as const,
}

export function useVentas(filtros: VentaFiltros, options: { enabled?: boolean; refetchInterval?: number } = {}) {
  return useQuery({
    queryKey: ventasKeys.list(filtros),
    queryFn: () => ventasService.list(filtros),
    placeholderData: keepPreviousData,
    ...options,
  })
}

export function useVenta(id: number | null) {
  return useQuery({
    queryKey: ventasKeys.detail(id ?? 0),
    queryFn: () => ventasService.get(id!),
    enabled: id !== null,
  })
}

/** Búsqueda de clientes por documento exacto o nombre (mínimo 3 caracteres). */
export function useBuscarClientes(q: string) {
  const termino = q.trim()
  return useQuery({
    queryKey: ventasKeys.clientes(termino),
    queryFn: () => ventasService.buscarClientes(termino),
    enabled: termino.length >= 3,
    staleTime: 60_000,
  })
}

/** Lo que cambia una venta: la lista de ventas, el saldo de caja y el stock. */
function useInvalidarVentas() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: ventasKeys.all })
    queryClient.invalidateQueries({ queryKey: cajaKeys.all })
    queryClient.invalidateQueries({ queryKey: productosKeys.all })
  }
}

export function useCrearPedido() {
  const invalidar = useInvalidarVentas()
  return useMutation({
    mutationFn: (payload: PedidoPayload) => ventasService.crearPedido(payload),
    onSuccess: invalidar,
  })
}

export function useCobrarVenta() {
  const invalidar = useInvalidarVentas()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: CobroPayload }) => ventasService.cobrar(id, payload),
    onSuccess: invalidar,
  })
}

export function useAnularVenta() {
  const invalidar = useInvalidarVentas()
  return useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo: string }) => ventasService.anular(id, motivo),
    onSuccess: invalidar,
  })
}

export function useActualizarCodigoOperacion() {
  const invalidar = useInvalidarVentas()
  return useMutation({
    mutationFn: ({ pagoId, codigo }: { pagoId: number; codigo: string }) =>
      ventasService.actualizarCodigoOperacion(pagoId, codigo),
    onSuccess: invalidar,
  })
}
