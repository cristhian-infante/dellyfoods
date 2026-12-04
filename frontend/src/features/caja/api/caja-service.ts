import { http } from "@/lib/http"
import type { PaginatedResponse, ResourceResponse } from "@/lib/api-types"
import type { AbrirCajaPayload, CerrarCajaPayload, SesionCaja } from "@/features/caja/types"

/** Llamadas HTTP del módulo Caja. */
export const cajaService = {
  /** Caja abierta de la sucursal; `null` si no hay ninguna. */
  async actual(sucursalId?: number) {
    const { data } = await http.get<{ data: SesionCaja | null }>("/caja/actual", {
      params: sucursalId ? { sucursal_id: sucursalId } : undefined,
    })
    return data.data
  },

  async abrir(payload: AbrirCajaPayload) {
    const { data } = await http.post<ResourceResponse<SesionCaja>>("/caja/abrir", payload)
    return data.data
  },

  async cerrar(id: number, payload: CerrarCajaPayload) {
    const { data } = await http.post<ResourceResponse<SesionCaja>>(`/caja/${id}/cerrar`, payload)
    return data.data
  },

  async sesiones(params: { sucursal_id?: number; page?: number; per_page?: number }) {
    const { data } = await http.get<PaginatedResponse<SesionCaja>>("/caja/sesiones", { params })
    return data
  },

  async sesion(id: number) {
    const { data } = await http.get<ResourceResponse<SesionCaja>>(`/caja/sesiones/${id}`)
    return data.data
  },
}
