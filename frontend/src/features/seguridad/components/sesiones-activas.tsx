import { useState } from "react"
import { LogOutIcon, MonitorIcon, SmartphoneIcon } from "lucide-react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useCerrarSesion, useSesionesActivas } from "@/features/seguridad/hooks/use-seguridad"
import type { SesionActiva } from "@/features/seguridad/types"
import { ROL_LABEL } from "@/features/trabajadores/constants"
import { formatDateTime } from "@/lib/format"
import { getApiErrorMessage } from "@/lib/http"

/** "Chrome en Windows" a partir del User-Agent. Orden importa: Edge y Opera también dicen "Chrome". */
function describirDispositivo(ua: string | null) {
  if (!ua) return { texto: "Sin datos", movil: false }
  const navegador = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Navegador"
  const sistema = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad/.test(ua)
      ? "iOS"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : null
  return {
    texto: sistema ? `${navegador} en ${sistema}` : navegador,
    movil: /Mobile|Android|iPhone|iPad/.test(ua),
  }
}

export function SesionesActivas() {
  const { data, isLoading, isError } = useSesionesActivas()
  const cerrar = useCerrarSesion()
  const [confirmando, setConfirmando] = useState<SesionActiva | null>(null)

  const confirmar = async () => {
    if (!confirmando) return
    try {
      await cerrar.mutateAsync(confirmando.id)
      toast.success(`Se cerró la sesión de ${confirmando.usuario.nombre}.`)
      setConfirmando(null)
    } catch (err) {
      toast.error(getApiErrorMessage(err, "No se pudo cerrar la sesión.", ["sesion"]))
    }
  }

  if (isLoading) return <Skeleton className="h-72" />
  if (isError || !data) {
    return <p className="text-sm text-destructive">No se pudieron cargar las sesiones. Recarga la página.</p>
  }

  const trabajadores = new Set(data.map((s) => s.usuario.id)).size

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {data.length === 1 ? "1 sesión abierta" : `${data.length} sesiones abiertas`} de{" "}
        {trabajadores === 1 ? "1 trabajador" : `${trabajadores} trabajadores`}. Cierra las que no reconozcas o las
        de un equipo perdido: esa persona tendrá que volver a ingresar.
      </p>

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Trabajador</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Sucursal</TableHead>
              <TableHead>Dispositivo</TableHead>
              <TableHead>Inicio</TableHead>
              <TableHead>Última actividad</TableHead>
              <TableHead className="w-0" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  No hay sesiones abiertas.
                </TableCell>
              </TableRow>
            ) : (
              data.map((s) => {
                const dispositivo = describirDispositivo(s.user_agent)
                const Icono = dispositivo.movil ? SmartphoneIcon : MonitorIcon
                return (
                  <TableRow key={s.id}>
                    <TableCell>
                      <div className="font-medium">{s.usuario.nombre}</div>
                      <div className="text-xs text-muted-foreground">{s.usuario.username}</div>
                    </TableCell>
                    <TableCell>{s.usuario.rol ? ROL_LABEL[s.usuario.rol] : "—"}</TableCell>
                    <TableCell>{s.usuario.sucursal ?? "Todas"}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2" title={s.user_agent ?? undefined}>
                        <Icono className="size-4 shrink-0 text-muted-foreground" />
                        <div>
                          <div>{dispositivo.texto}</div>
                          <div className="text-xs text-muted-foreground tabular-nums">{s.ip ?? "IP no registrada"}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums">{formatDateTime(s.creada_en)}</TableCell>
                    <TableCell className="tabular-nums">{formatDateTime(s.ultimo_uso_en)}</TableCell>
                    <TableCell className="text-right">
                      {s.actual ? (
                        <Badge variant="secondary">Esta sesión</Badge>
                      ) : (
                        <Button variant="outline" size="sm" onClick={() => setConfirmando(s)}>
                          <LogOutIcon /> Cerrar
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={confirmando !== null} onOpenChange={(open) => !open && setConfirmando(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Cerrar la sesión de {confirmando?.usuario.nombre}?</AlertDialogTitle>
            <AlertDialogDescription>
              Saldrá del sistema en ese dispositivo ({describirDispositivo(confirmando?.user_agent ?? null).texto}) y
              tendrá que volver a ingresar con su usuario y contraseña. Si sospechas que alguien más la conoce,
              restablécela en Trabajadores.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={cerrar.isPending} onClick={() => void confirmar()}>
              Cerrar sesión
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
