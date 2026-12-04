import type { PaginatedResponse, ResourceResponse } from "@/lib/api-types"
import { http } from "@/lib/http"
import type { Trabajador, TrabajadorFiltros, TrabajadorPayload } from "@/features/trabajadores/types"

export const trabajadoresService = {
  async list(filtros: TrabajadorFiltros) {
    const params = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v !== undefined && v !== ""))
    const { data } = await http.get<PaginatedResponse<Trabajador>>("/usuarios", { params })
    return data
  },

  async create(payload: TrabajadorPayload) {
    const { data } = await http.post<ResourceResponse<Trabajador>>("/usuarios", payload)
    return data.data
  },

  async update(id: number, payload: TrabajadorPayload) {
    const { data } = await http.put<ResourceResponse<Trabajador>>(`/usuarios/${id}`, payload)
    return data.data
  },

  async cambiarEstado(id: number, activo: boolean) {
    const { data } = await http.patch<ResourceResponse<Trabajador>>(`/usuarios/${id}/estado`, { activo })
    return data.data
  },

  async restablecerPassword(id: number, password: string) {
    const { data } = await http.post<ResourceResponse<Trabajador>>(`/usuarios/${id}/password`, { password })
    return data.data
  },
}
