import type { PaginatedResponse, ResourceResponse } from "@/lib/api-types"
import { http } from "@/lib/http"
import type { Proveedor, ProveedorFiltros, ProveedorPayload } from "@/features/proveedores/types"

export const proveedoresService = {
  async list(filtros: ProveedorFiltros) {
    const params = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v !== undefined && v !== ""))
    const { data } = await http.get<PaginatedResponse<Proveedor>>("/proveedores", { params })
    return data
  },

  async create(payload: ProveedorPayload) {
    const { data } = await http.post<ResourceResponse<Proveedor>>("/proveedores", payload)
    return data.data
  },

  async update(id: number, payload: ProveedorPayload) {
    const { data } = await http.put<ResourceResponse<Proveedor>>(`/proveedores/${id}`, payload)
    return data.data
  },

  async cambiarEstado(id: number, activo: boolean) {
    const { data } = await http.patch<ResourceResponse<Proveedor>>(`/proveedores/${id}/estado`, { activo })
    return data.data
  },
}
