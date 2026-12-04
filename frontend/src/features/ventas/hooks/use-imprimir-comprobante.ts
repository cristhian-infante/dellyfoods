import { useCallback } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { empresaQuery } from "@/features/configuracion/hooks/use-empresa"
import { imprimirComprobante } from "@/features/ventas/lib/imprimir-comprobante"
import type { Venta } from "@/features/ventas/types"
import { getApiErrorMessage } from "@/lib/http"

/** Imprime el comprobante de una venta (obtiene los datos de la empresa si aún no están en caché). */
export function useImprimirComprobante() {
  const queryClient = useQueryClient()

  return useCallback(
    async (venta: Venta) => {
      try {
        const empresa = await queryClient.fetchQuery(empresaQuery)
        imprimirComprobante(venta, empresa)
      } catch (err) {
        toast.error(getApiErrorMessage(err, "No se pudo preparar la impresión."))
      }
    },
    [queryClient]
  )
}
