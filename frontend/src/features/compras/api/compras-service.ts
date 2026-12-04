import type { MetodoPago } from "@/features/caja/types"
import type { Compra, CompraFiltros, CompraPayload, ResumenCompras } from "@/features/compras/types"
import type { PaginatedResponse, ResourceResponse } from "@/lib/api-types"
import { http } from "@/lib/http"

type ListaCompras = PaginatedResponse<Compra> & { resumen: ResumenCompras }

export const comprasService = {
  async list(filtros: CompraFiltros) {
    const params = Object.fromEntries(
      Object.entries({ ...filtros, por_pagar: filtros.por_pagar ? 1 : undefined }).filter(
        ([, v]) => v !== undefined && v !== ""
      )
    )
    const { data } = await http.get<ListaCompras>("/compras", { params })
    return data
  },

  async get(id: number) {
    const { data } = await http.get<ResourceResponse<Compra>>(`/compras/${id}`)
    return data.data
  },

  async create(payload: CompraPayload) {
    const { data } = await http.post<ResourceResponse<Compra>>("/compras", payload)
    return data.data
  },

  async pagar(id: number, payload: { metodo_pago: MetodoPago; pagado_desde_caja: boolean }) {
    const { data } = await http.post<ResourceResponse<Compra>>(`/compras/${id}/pagar`, payload)
    return data.data
  },

  async anular(id: number, motivo: string) {
    const { data } = await http.post<ResourceResponse<Compra>>(`/compras/${id}/anular`, { motivo })
    return data.data
  },
}
