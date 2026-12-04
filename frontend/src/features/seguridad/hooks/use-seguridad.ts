import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import type { Permission, Role } from "@/features/auth/permissions"
import type { RolesYPermisos, RolPermisos, SesionActiva } from "@/features/seguridad/types"
import { http } from "@/lib/http"

export const seguridadKeys = {
  roles: ["seguridad", "roles"] as const,
  sesiones: ["seguridad", "sesiones"] as const,
}

export function useRolesPermisos() {
  return useQuery({
    queryKey: seguridadKeys.roles,
    queryFn: async () => {
      const { data } = await http.get<{ data: RolesYPermisos }>("/seguridad/roles")
      return data.data
    },
  })
}

export function useActualizarPermisosRol() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ rol, permisos }: { rol: Role; permisos: Permission[] }) => {
      const { data } = await http.put<{ data: RolPermisos }>(`/seguridad/roles/${rol}`, { permisos })
      return data.data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: seguridadKeys.roles }),
  })
}

export function useSesionesActivas() {
  return useQuery({
    queryKey: seguridadKeys.sesiones,
    queryFn: async () => {
      const { data } = await http.get<{ data: SesionActiva[] }>("/seguridad/sesiones")
      return data.data
    },
    refetchInterval: 60_000,
  })
}

export function useCerrarSesion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => http.delete(`/seguridad/sesiones/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: seguridadKeys.sesiones }),
  })
}
