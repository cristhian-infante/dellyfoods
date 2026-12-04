import type { Gasto, GastoFiltros, GastoPayload, ResumenGastos } from "@/features/gastos/types"
import type { PaginatedResponse, ResourceResponse } from "@/lib/api-types"
import { http } from "@/lib/http"

type ListaGastos = PaginatedResponse<Gasto> & { resumen: ResumenGastos }

export const gastosService = {
  async list(filtros: GastoFiltros) {
    const params = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v !== undefined && v !== ""))
    const { data } = await http.get<ListaGastos>("/gastos", { params })
    return data
  },

  async create(payload: GastoPayload) {
    const { data } = await http.post<ResourceResponse<Gasto>>("/gastos", payload)
    return data.data
  },

  async anular(id: number, motivo: string) {
    const { data } = await http.post<ResourceResponse<Gasto>>(`/gastos/${id}/anular`, { motivo })
    return data.data
  },
}
