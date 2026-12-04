import type {
  Produccion,
  ProduccionFiltros,
  ProduccionPayload,
  Receta,
  RecetaFiltros,
  RecetaPayload,
} from "@/features/produccion/types"
import type { PaginatedResponse, ResourceResponse } from "@/lib/api-types"
import { http } from "@/lib/http"

const limpiar = (params: object) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""))

export const recetasService = {
  async list(filtros: RecetaFiltros) {
    const { data } = await http.get<PaginatedResponse<Receta>>("/recetas", { params: limpiar(filtros) })
    return data
  },

  async create(payload: RecetaPayload) {
    const { data } = await http.post<ResourceResponse<Receta>>("/recetas", payload)
    return data.data
  },

  async update(id: number, payload: RecetaPayload) {
    const { data } = await http.put<ResourceResponse<Receta>>(`/recetas/${id}`, payload)
    return data.data
  },

  async cambiarEstado(id: number, activo: boolean) {
    const { data } = await http.patch<ResourceResponse<Receta>>(`/recetas/${id}/estado`, { activo })
    return data.data
  },
}

export const produccionesService = {
  async list(filtros: ProduccionFiltros) {
    const { data } = await http.get<PaginatedResponse<Produccion>>("/producciones", { params: limpiar(filtros) })
    return data
  },

  async get(id: number) {
    const { data } = await http.get<ResourceResponse<Produccion>>(`/producciones/${id}`)
    return data.data
  },

  async create(payload: ProduccionPayload) {
    const { data } = await http.post<ResourceResponse<Produccion>>("/producciones", payload)
    return data.data
  },

  async update(id: number, payload: ProduccionPayload) {
    const { data } = await http.put<ResourceResponse<Produccion>>(`/producciones/${id}`, payload)
    return data.data
  },

  async completar(id: number, payload: ProduccionPayload) {
    const { data } = await http.post<ResourceResponse<Produccion>>(`/producciones/${id}/completar`, payload)
    return data.data
  },

  async anular(id: number, motivo: string) {
    const { data } = await http.post<ResourceResponse<Produccion>>(`/producciones/${id}/anular`, { motivo })
    return data.data
  },
}
