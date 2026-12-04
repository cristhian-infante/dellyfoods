import { keepPreviousData, useQuery } from "@tanstack/react-query"

import type { Dashboard } from "@/features/dashboard/types"
import { http } from "@/lib/http"

/** Resumen del día. `sucursalId` undefined = todas (solo quien accede a todas). */
export function useDashboard(sucursalId: number | undefined) {
  return useQuery({
    queryKey: ["dashboard", sucursalId ?? "todas"],
    queryFn: async () => {
      const { data } = await http.get<{ data: Dashboard }>("/dashboard", {
        params: sucursalId ? { sucursal_id: sucursalId } : undefined,
      })
      return data.data
    },
    placeholderData: keepPreviousData,
    // Es la pantalla que queda abierta: se actualiza sola cada minuto.
    refetchInterval: 60_000,
  })
}
