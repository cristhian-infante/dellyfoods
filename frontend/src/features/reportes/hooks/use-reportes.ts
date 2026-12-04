import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { isAxiosError } from "axios"

import type { FiltrosReporte, ReporteVentas } from "@/features/reportes/types"
import { http } from "@/lib/http"

const params = (f: FiltrosReporte) => ({ desde: f.desde, hasta: f.hasta, ...(f.sucursal_id ? { sucursal_id: f.sucursal_id } : {}) })

export function useReporteVentas(filtros: FiltrosReporte, enabled = true) {
  return useQuery({
    queryKey: ["reportes", "ventas", filtros],
    queryFn: async () => {
      const { data } = await http.get<{ data: ReporteVentas }>("/reportes/ventas", { params: params(filtros) })
      return data.data
    },
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Lee el mensaje de un error que llegó como blob (responseType "blob"). */
async function mensajeDeBlob(blob: Blob): Promise<string | undefined> {
  try {
    return (JSON.parse(await blob.text()) as { message?: string }).message
  } catch {
    return undefined
  }
}

/** Descarga el Excel del reporte. */
export function useDescargarVentasExcel() {
  return useMutation({
    mutationFn: async (filtros: FiltrosReporte) => {
      try {
        const respuesta = await http.get<Blob>("/reportes/ventas/excel", { params: params(filtros), responseType: "blob" })
        const url = URL.createObjectURL(respuesta.data)
        const enlace = document.createElement("a")
        enlace.href = url
        enlace.download = `ventas_${filtros.desde}_al_${filtros.hasta}.xlsx`
        enlace.click()
        URL.revokeObjectURL(url)
      } catch (err) {
        if (isAxiosError(err) && err.response?.data instanceof Blob) {
          throw new Error((await mensajeDeBlob(err.response.data)) ?? "No se pudo descargar el Excel.")
        }
        throw err
      }
    },
  })
}
