import { http } from "@/lib/http"
import type { PaginatedResponse, ResourceResponse } from "@/lib/api-types"
import type {
  AjusteStockPayload,
  Categoria,
  CategoriaPayload,
  MovimientoInventario,
  Producto,
  ProductoFiltros,
  ProductoPayload,
  Sucursal,
} from "@/features/productos/types"

/** Quita filtros vacíos para no ensuciar la URL ni la clave de caché. */
function cleanParams(params: object) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== "" && value !== false)
  )
}

/** Llamadas HTTP del módulo Productos. Sin estado: la caché la maneja TanStack Query. */
export const productosService = {
  async list(filtros: ProductoFiltros) {
    const params = cleanParams({
      ...filtros,
      bajo_stock: filtros.bajo_stock ? 1 : undefined,
      vendible: filtros.vendible ? 1 : undefined,
    })
    const { data } = await http.get<PaginatedResponse<Producto, { sucursal_id: number | null }>>(
      "/productos",
      { params }
    )
    return data
  },

  async get(id: number) {
    const { data } = await http.get<ResourceResponse<Producto>>(`/productos/${id}`)
    return data.data
  },

  async create(payload: ProductoPayload) {
    const { data } = await http.post<ResourceResponse<Producto>>("/productos", payload)
    return data.data
  },

  async update(id: number, payload: ProductoPayload) {
    const { data } = await http.put<ResourceResponse<Producto>>(`/productos/${id}`, payload)
    return data.data
  },

  async setActivo(id: number, activo: boolean) {
    const { data } = await http.patch<ResourceResponse<Producto>>(`/productos/${id}/estado`, { activo })
    return data.data
  },

  /** Producto activo por código de barras o SKU exacto (escáner). Lanza 404 si no existe. */
  async porCodigo(codigo: string, sucursalId?: number) {
    const { data } = await http.get<ResourceResponse<Producto>>(
      `/productos/codigo/${encodeURIComponent(codigo)}`,
      { params: sucursalId ? { sucursal_id: sucursalId } : undefined }
    )
    return data.data
  },

  async movimientos(id: number, params: { page?: number; sucursal_id?: number }) {
    const { data } = await http.get<PaginatedResponse<MovimientoInventario>>(
      `/productos/${id}/movimientos`,
      { params: cleanParams(params) }
    )
    return data
  },

  async ajustar(id: number, payload: AjusteStockPayload) {
    const { data } = await http.post<ResourceResponse<MovimientoInventario>>(
      `/productos/${id}/ajustes`,
      payload
    )
    return data.data
  },

  async categorias() {
    const { data } = await http.get<{ data: Categoria[] }>("/categorias")
    return data.data
  },

  /** Activas e inactivas, con su cantidad de productos (pantalla de gestión). */
  async categoriasTodas() {
    const { data } = await http.get<{ data: Categoria[] }>("/categorias", { params: { todas: 1 } })
    return data.data
  },

  async actualizarCategoria(id: number, payload: CategoriaPayload) {
    const { data } = await http.put<ResourceResponse<Categoria>>(`/categorias/${id}`, payload)
    return data.data
  },

  /** 409 si tiene productos: en ese caso hay que desactivarla. */
  async eliminarCategoria(id: number) {
    await http.delete(`/categorias/${id}`)
  },

  async crearCategoria(payload: CategoriaPayload) {
    const { data } = await http.post<ResourceResponse<Categoria>>("/categorias", payload)
    return data.data
  },

  async sucursales() {
    const { data } = await http.get<{ data: Sucursal[] }>("/sucursales")
    return data.data
  },
}
