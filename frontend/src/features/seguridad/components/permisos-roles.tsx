import { useState } from "react"
import { LockIcon } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { Permission } from "@/features/auth/permissions"
import { useActualizarPermisosRol, useRolesPermisos } from "@/features/seguridad/hooks/use-seguridad"
import type { PermisoCatalogo, RolPermisos } from "@/features/seguridad/types"
import { ROL_DESCRIPCION, ROL_LABEL } from "@/features/trabajadores/constants"
import { getApiErrorMessage } from "@/lib/http"

const BLOQUEO_LABEL = { siempre: "Siempre activo", solo_gerente: "Solo gerente" } as const

/** Permisos de cada rol: una pestaña por rol con sus permisos agrupados por módulo. */
export function PermisosRoles() {
  const { data, isLoading, isError } = useRolesPermisos()
  const [rol, setRol] = useState<string>("supervisor")

  if (isLoading) return <Skeleton className="h-96" />
  if (isError || !data) {
    return <p className="text-sm text-destructive">No se pudieron cargar los roles. Recarga la página.</p>
  }

  return (
    <Tabs value={rol} onValueChange={(v) => setRol(String(v))} className="gap-4">
      <TabsList className="h-auto flex-wrap">
        {data.roles.map((r) => (
          <TabsTrigger key={r.nombre} value={r.nombre}>
            {!r.editable && <LockIcon />}
            {ROL_LABEL[r.nombre]}
            <span className="text-xs text-muted-foreground tabular-nums">{r.usuarios}</span>
          </TabsTrigger>
        ))}
      </TabsList>
      {data.roles.map((r) => (
        <TabsContent key={r.nombre} value={r.nombre}>
          {/* La key reinicia el borrador cuando llegan los permisos guardados. */}
          <EditorRol key={`${r.nombre}:${r.permisos.join(",")}`} rol={r} catalogo={data.permisos} />
        </TabsContent>
      ))}
    </Tabs>
  )
}

function agrupar(catalogo: PermisoCatalogo[]) {
  const grupos = new Map<string, PermisoCatalogo[]>()
  for (const p of catalogo) grupos.set(p.grupo, [...(grupos.get(p.grupo) ?? []), p])
  return [...grupos.entries()]
}

function EditorRol({ rol, catalogo }: { rol: RolPermisos; catalogo: PermisoCatalogo[] }) {
  const [seleccion, setSeleccion] = useState(() => new Set<Permission>(rol.permisos))
  const guardar = useActualizarPermisosRol()

  const editables = catalogo.filter((p) => p.bloqueo === null).map((p) => p.nombre)
  const original = new Set(rol.permisos)
  const cambios = editables.filter((p) => seleccion.has(p) !== original.has(p)).length

  const activo = (p: PermisoCatalogo) =>
    !rol.editable || p.bloqueo === "siempre" ? true : p.bloqueo === "solo_gerente" ? false : seleccion.has(p.nombre)

  const alternar = (permiso: Permission, valor: boolean) =>
    setSeleccion((prev) => {
      const nuevo = new Set(prev)
      if (valor) nuevo.add(permiso)
      else nuevo.delete(permiso)
      return nuevo
    })

  const enviar = async () => {
    try {
      await guardar.mutateAsync({ rol: rol.nombre, permisos: editables.filter((p) => seleccion.has(p)) })
      toast.success(`Permisos de ${ROL_LABEL[rol.nombre]} guardados. Ya rigen para sus trabajadores.`)
    } catch (err) {
      toast.error(getApiErrorMessage(err, "No se pudieron guardar los permisos.", ["permisos"]))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card size="sm">
        <CardHeader>
          <CardTitle>{ROL_LABEL[rol.nombre]}</CardTitle>
          <CardDescription>
            {ROL_DESCRIPCION[rol.nombre]}{" "}
            {rol.usuarios === 1 ? "1 trabajador activo." : `${rol.usuarios} trabajadores activos.`}
          </CardDescription>
        </CardHeader>
        {!rol.editable && (
          <CardContent className="flex items-start gap-2 text-sm text-muted-foreground">
            <LockIcon className="mt-0.5 size-4 shrink-0" />
            Tiene todos los permisos y no se puede editar, para que siempre haya alguien que administre el sistema.
          </CardContent>
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {agrupar(catalogo).map(([grupo, permisos]) => (
          <Card key={grupo} size="sm">
            <CardHeader>
              <CardTitle className="text-sm">{grupo}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col divide-y">
              {permisos.map((p) => {
                const bloqueado = !rol.editable || p.bloqueo !== null
                return (
                  <label
                    key={p.nombre}
                    className="flex items-center justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0 has-disabled:cursor-default"
                  >
                    <span className="flex flex-wrap items-center gap-2">
                      {p.etiqueta}
                      {rol.editable && p.bloqueo && (
                        <Badge variant="outline" className="font-normal text-muted-foreground">
                          {BLOQUEO_LABEL[p.bloqueo]}
                        </Badge>
                      )}
                    </span>
                    <Switch
                      checked={activo(p)}
                      disabled={bloqueado || guardar.isPending}
                      onCheckedChange={(v) => alternar(p.nombre, v)}
                    />
                  </label>
                )
              })}
            </CardContent>
          </Card>
        ))}
      </div>

      {rol.editable && (
        <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-end gap-2 border-t bg-background/95 px-1 py-3 backdrop-blur">
          <p className="mr-auto text-sm text-muted-foreground">
            {cambios === 0
              ? "Los cambios rigen apenas se guardan. Cada trabajador ve su menú actualizado al volver a la pestaña."
              : cambios === 1
                ? "1 cambio sin guardar."
                : `${cambios} cambios sin guardar.`}
          </p>
          <Button
            variant="outline"
            disabled={cambios === 0 || guardar.isPending}
            onClick={() => setSeleccion(new Set(rol.permisos))}
          >
            Descartar
          </Button>
          <Button disabled={cambios === 0 || guardar.isPending} onClick={() => void enviar()}>
            {guardar.isPending ? "Guardando…" : "Guardar cambios"}
          </Button>
        </div>
      )}
    </div>
  )
}
