import type { Empresa, EmpresaPayload, SucursalPayload } from "@/features/configuracion/types"
import type { Sucursal } from "@/features/productos/types"
import { http } from "@/lib/http"

export const empresaService = {
  async get() {
    const { data } = await http.get<{ data: Empresa }>("/empresa")
    return data.data
  },

  async update(payload: EmpresaPayload) {
    const { data } = await http.put<{ data: Empresa }>("/empresa", payload)
    return data.data
  },

  async actualizarSucursal(id: number, payload: SucursalPayload) {
    const { data } = await http.put<{ data: Sucursal }>(`/sucursales/${id}`, payload)
    return data.data
  },
}
