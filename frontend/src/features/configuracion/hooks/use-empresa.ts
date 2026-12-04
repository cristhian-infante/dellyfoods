import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { empresaService } from "@/features/configuracion/api/empresa-service"
import type { EmpresaPayload, SucursalPayload } from "@/features/configuracion/types"
import { productosKeys } from "@/features/productos/hooks/use-productos"

/** Se usa también fuera de componentes (impresión): `queryClient.fetchQuery(empresaQuery)`. */
export const empresaQuery = queryOptions({
  queryKey: ["empresa"],
  queryFn: empresaService.get,
  staleTime: 30 * 60_000,
})

export function useEmpresa() {
  return useQuery(empresaQuery)
}

export function useGuardarEmpresa() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: EmpresaPayload) => empresaService.update(payload),
    onSuccess: (empresa) => queryClient.setQueryData(empresaQuery.queryKey, empresa),
  })
}

export function useGuardarSucursal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: SucursalPayload }) =>
      empresaService.actualizarSucursal(id, payload),
    // La lista de sucursales se usa en selectores y en el comprobante; las ventas traen el nombre.
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productosKeys.sucursales })
      queryClient.invalidateQueries({ queryKey: ["ventas"] })
    },
  })
}
