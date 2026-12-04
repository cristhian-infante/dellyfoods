import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import type { MetodoPago } from "@/features/caja/types"
import { comprasService } from "@/features/compras/api/compras-service"
import type { CompraFiltros, CompraPayload } from "@/features/compras/types"
import { productosKeys } from "@/features/productos/hooks/use-productos"
import { proveedoresKeys } from "@/features/proveedores/hooks/use-proveedores"

export const comprasKeys = {
  all: ["compras"] as const,
  list: (filtros: CompraFiltros) => [...comprasKeys.all, "list", filtros] as const,
  detail: (id: number) => [...comprasKeys.all, "detail", id] as const,
}

export function useCompras(filtros: CompraFiltros, enabled = true) {
  return useQuery({
    queryKey: comprasKeys.list(filtros),
    queryFn: () => comprasService.list(filtros),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useCompra(id: number | null) {
  return useQuery({
    queryKey: comprasKeys.detail(id ?? 0),
    queryFn: () => comprasService.get(id!),
    enabled: id !== null,
  })
}

/** Una compra cambia stock y costo (productos), la caja (si se pagó desde ella) y el conteo del proveedor. */
function useInvalidarTodo() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: comprasKeys.all })
    queryClient.invalidateQueries({ queryKey: productosKeys.all })
    queryClient.invalidateQueries({ queryKey: proveedoresKeys.all })
    queryClient.invalidateQueries({ queryKey: ["caja"] })
  }
}

export function useRegistrarCompra() {
  const invalidar = useInvalidarTodo()
  return useMutation({
    mutationFn: (payload: CompraPayload) => comprasService.create(payload),
    onSuccess: invalidar,
  })
}

export function usePagarCompra() {
  const invalidar = useInvalidarTodo()
  return useMutation({
    mutationFn: ({ id, metodo_pago, pagado_desde_caja }: { id: number; metodo_pago: MetodoPago; pagado_desde_caja: boolean }) =>
      comprasService.pagar(id, { metodo_pago, pagado_desde_caja }),
    onSuccess: invalidar,
  })
}

export function useAnularCompra() {
  const invalidar = useInvalidarTodo()
  return useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo: string }) => comprasService.anular(id, motivo),
    onSuccess: invalidar,
  })
}
