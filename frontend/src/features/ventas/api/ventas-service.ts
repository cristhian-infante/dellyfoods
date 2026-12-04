import { http } from "@/lib/http"
import type { PaginatedResponse, ResourceResponse } from "@/lib/api-types"
import type { Cliente, CobroPayload, PedidoPayload, Venta, VentaFiltros } from "@/features/ventas/types"

function cleanParams(params: object) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== "" && value !== false)
  )
}

/** Llamadas HTTP del módulo Ventas (pedidos, cobro, anulación y clientes). */
export const ventasService = {
  async list(filtros: VentaFiltros) {
    const params = cleanParams({ ...filtros, mios: filtros.mios ? 1 : undefined })
    const { data } = await http.get<PaginatedResponse<Venta>>("/ventas", { params })
    return data
  },

  async get(id: number) {
    const { data } = await http.get<ResourceResponse<Venta>>(`/ventas/${id}`)
    return data.data
  },

  async crearPedido(payload: PedidoPayload) {
    const { data } = await http.post<ResourceResponse<Venta>>("/ventas", payload)
    return data.data
  },

  async cobrar(id: number, payload: CobroPayload) {
    const { data } = await http.post<ResourceResponse<Venta>>(`/ventas/${id}/cobrar`, payload)
    return data.data
  },

  async anular(id: number, motivo: string) {
    const { data } = await http.post<ResourceResponse<Venta>>(`/ventas/${id}/anular`, { motivo })
    return data.data
  },

  async actualizarCodigoOperacion(pagoId: number, codigo: string) {
    const { data } = await http.patch<ResourceResponse<Venta>>(`/pagos/${pagoId}/codigo-operacion`, {
      codigo_operacion: codigo,
    })
    return data.data
  },

  async buscarClientes(q: string) {
    const { data } = await http.get<{ data: Cliente[] }>("/clientes", { params: { q } })
    return data.data
  },
}
