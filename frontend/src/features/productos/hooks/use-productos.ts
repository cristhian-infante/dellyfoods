import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { productosService } from "@/features/productos/api/productos-service"
import type {
  AjusteStockPayload,
  CategoriaPayload,
  ProductoFiltros,
  ProductoPayload,
} from "@/features/productos/types"

/** Claves de caché centralizadas: evita strings sueltos al invalidar. */
export const productosKeys = {
  all: ["productos"] as const,
  lists: () => [...productosKeys.all, "list"] as const,
  list: (filtros: ProductoFiltros) => [...productosKeys.lists(), filtros] as const,
  detail: (id: number) => [...productosKeys.all, "detail", id] as const,
  movimientos: (id: number, params: object) => [...productosKeys.all, "movimientos", id, params] as const,
  categorias: ["categorias"] as const,
  categoriasTodas: ["categorias", "todas"] as const,
  sucursales: ["sucursales"] as const,
}

export function useProductos(filtros: ProductoFiltros) {
  return useQuery({
    queryKey: productosKeys.list(filtros),
    queryFn: () => productosService.list(filtros),
    placeholderData: keepPreviousData, // la tabla no parpadea al cambiar de página o filtro
  })
}

export function useProducto(id: number | null) {
  return useQuery({
    queryKey: productosKeys.detail(id ?? 0),
    queryFn: () => productosService.get(id!),
    enabled: id !== null,
  })
}

export function useMovimientos(id: number | null, params: { page?: number; sucursal_id?: number }) {
  return useQuery({
    queryKey: productosKeys.movimientos(id ?? 0, params),
    queryFn: () => productosService.movimientos(id!, params),
    enabled: id !== null,
    placeholderData: keepPreviousData,
  })
}

export function useCategorias() {
  return useQuery({
    queryKey: productosKeys.categorias,
    queryFn: productosService.categorias,
    staleTime: 5 * 60_000,
  })
}

export function useCategoriasTodas(enabled = true) {
  return useQuery({
    queryKey: productosKeys.categoriasTodas,
    queryFn: productosService.categoriasTodas,
    enabled,
  })
}

export function useSucursales() {
  return useQuery({
    queryKey: productosKeys.sucursales,
    queryFn: productosService.sucursales,
    staleTime: 30 * 60_000,
  })
}

export function useGuardarProducto() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: ProductoPayload }) =>
      id ? productosService.update(id, payload) : productosService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productosKeys.all })
      queryClient.invalidateQueries({ queryKey: productosKeys.categorias }) // cambia productos_count
    },
  })
}

export function useCambiarEstadoProducto() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, activo }: { id: number; activo: boolean }) =>
      productosService.setActivo(id, activo),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: productosKeys.all }),
  })
}

export function useAjustarStock() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: AjusteStockPayload }) =>
      productosService.ajustar(id, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: productosKeys.all }),
  })
}

export function useCrearCategoria() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CategoriaPayload) => productosService.crearCategoria(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: productosKeys.categorias }),
  })
}

export function useActualizarCategoria() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: CategoriaPayload }) =>
      productosService.actualizarCategoria(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productosKeys.categorias }) // incluye "todas"
      queryClient.invalidateQueries({ queryKey: productosKeys.all }) // la tabla muestra el nombre
    },
  })
}

export function useEliminarCategoria() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => productosService.eliminarCategoria(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: productosKeys.categorias }),
  })
}
