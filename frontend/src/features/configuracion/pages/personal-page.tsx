import { useState } from "react"
import { KeyRoundIcon, PencilIcon, PlusIcon, SearchIcon } from "lucide-react"
import { toast } from "sonner"

import { DataPagination } from "@/components/shared/data-pagination"
import { OptionsSelect } from "@/components/shared/options-select"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Role } from "@/features/auth/permissions"
import { ESTADO_FILTRO_LABEL, toOptions } from "@/features/productos/constants"
import { useSucursales } from "@/features/productos/hooks/use-productos"
import type { EstadoFiltro } from "@/features/productos/types"
import { RestablecerPasswordDialog } from "@/features/trabajadores/components/restablecer-password-dialog"
import { TrabajadorFormDialog } from "@/features/trabajadores/components/trabajador-form-dialog"
import { ROL_LABEL, ROL_OPTIONS, esGerente } from "@/features/trabajadores/constants"
import { useCambiarEstadoTrabajador, useTrabajadores } from "@/features/trabajadores/hooks/use-trabajadores"
import type { Trabajador } from "@/features/trabajadores/types"
import { TIPO_DOCUMENTO_LABEL } from "@/features/ventas/constants"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { formatDateTime } from "@/lib/format"
import { getApiErrorMessage } from "@/lib/http"

const ESTADO_OPTIONS = toOptions(ESTADO_FILTRO_LABEL)
const TODOS = "todos"

export default function PersonalPage() {
  const [busqueda, setBusqueda] = useState("")
  const q = useDebouncedValue(busqueda.trim(), 300)
  const [rol, setRol] = useState(TODOS)
  const [sucursal, setSucursal] = useState(TODOS)
  const [estado, setEstado] = useState<EstadoFiltro>("activos")
  const [page, setPage] = useState(1)
  const trabajadores = useTrabajadores({
    q: q || undefined,
    rol: rol === TODOS ? undefined : (rol as Role),
    sucursal_id: sucursal === TODOS ? undefined : Number(sucursal),
    estado,
    page,
    per_page: 20,
  })
  const sucursales = useSucursales()
  const cambiarEstado = useCambiarEstadoTrabajador()

  const [formOpen, setFormOpen] = useState(false)
  const [editando, setEditando] = useState<Trabajador | null>(null)
  const [restableciendo, setRestableciendo] = useState<Trabajador | null>(null)

  const abrir = (trabajador: Trabajador | null) => {
    setEditando(trabajador)
    setFormOpen(true)
  }

  const filtrar = (set: (v: string) => void) => (v: string) => {
    set(v || TODOS)
    setPage(1)
  }

  const alternarEstado = async (t: Trabajador) => {
    try {
      await cambiarEstado.mutateAsync({ id: t.id, activo: !t.activo })
      toast.success(
        t.activo
          ? `${t.nombre_completo} ya no puede ingresar (usuario desactivado).`
          : `${t.nombre_completo} ya puede ingresar (usuario activado).`,
      )
    } catch (err) {
      toast.error(getApiErrorMessage(err, "No se pudo cambiar el estado.", ["activo"]))
    }
  }

  const meta = trabajadores.data?.meta
  const filas = trabajadores.data?.data ?? []
  const hayFiltros = !!q || rol !== TODOS || sucursal !== TODOS

  let cuerpo
  if (trabajadores.isPending) {
    cuerpo = (
      <TableRow>
        <TableCell colSpan={7}>
          <Skeleton className="h-24" />
        </TableCell>
      </TableRow>
    )
  } else if (filas.length === 0) {
    cuerpo = (
      <TableRow>
        <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
          {hayFiltros ? "Ningún trabajador coincide con los filtros." : "No hay trabajadores en este estado."}
        </TableCell>
      </TableRow>
    )
  } else {
    cuerpo = filas.map((t) => (
      <TableRow key={t.id} className={t.activo ? undefined : "text-muted-foreground"}>
        <TableCell>
          <div className="font-medium">
            {t.nombre_completo}
            {t.es_yo && (
              <Badge variant="outline" className="ml-2">
                Tú
              </Badge>
            )}
            {!t.activo && (
              <Badge variant="secondary" className="ml-2">
                Inactivo
              </Badge>
            )}
          </div>
          <div className="text-xs text-muted-foreground">
            {t.numero_documento
              ? `${t.tipo_documento ? TIPO_DOCUMENTO_LABEL[t.tipo_documento] : ""} ${t.numero_documento}`
              : "Sin documento"}
            {t.telefono && ` · ${t.telefono}`}
          </div>
        </TableCell>
        <TableCell className="font-mono text-sm">{t.username}</TableCell>
        <TableCell>{t.rol ? ROL_LABEL[t.rol] : "—"}</TableCell>
        <TableCell>{esGerente(t.rol) ? "Todas" : (t.sucursal?.nombre ?? "—")}</TableCell>
        <TableCell className="text-sm">
          {t.ultimo_acceso ? formatDateTime(t.ultimo_acceso) : <span className="text-muted-foreground">Nunca</span>}
        </TableCell>
        <TableCell className="text-center">
          <Switch
            checked={t.activo}
            disabled={cambiarEstado.isPending || t.es_yo}
            aria-label={t.activo ? `Desactivar a ${t.nombre_completo}` : `Activar a ${t.nombre_completo}`}
            title={t.es_yo ? "No puedes desactivar tu propio usuario." : undefined}
            onCheckedChange={() => void alternarEstado(t)}
          />
        </TableCell>
        <TableCell>
          <div className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Restablecer contraseña de ${t.nombre_completo}`}
              title="Restablecer contraseña"
              onClick={() => setRestableciendo(t)}
            >
              <KeyRoundIcon />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Editar a ${t.nombre_completo}`}
              title="Editar"
              onClick={() => abrir(t)}
            >
              <PencilIcon />
            </Button>
          </div>
        </TableCell>
      </TableRow>
    ))
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Trabajadores"
        description="Quién puede ingresar al sistema, con qué rol y en qué sucursal. No se eliminan: se desactivan."
        actions={
          <Button onClick={() => abrir(null)}>
            <PlusIcon /> Nuevo trabajador
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-60">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busqueda}
            onChange={(e) => {
              setBusqueda(e.target.value)
              setPage(1)
            }}
            placeholder="Nombre, usuario o documento"
            className="pl-8"
            aria-label="Buscar trabajadores"
          />
        </div>
        <OptionsSelect
          aria-label="Rol"
          className="w-40"
          value={rol}
          onValueChange={filtrar(setRol)}
          options={[{ value: TODOS, label: "Todos los roles" }, ...ROL_OPTIONS]}
        />
        <OptionsSelect
          aria-label="Sucursal"
          className="w-44"
          value={sucursal}
          onValueChange={filtrar(setSucursal)}
          options={[
            { value: TODOS, label: "Todas las sucursales" },
            ...(sucursales.data ?? []).map((s) => ({ value: String(s.id), label: s.nombre })),
          ]}
        />
        <OptionsSelect
          aria-label="Estado"
          className="w-36"
          value={estado}
          onValueChange={(v) => {
            setEstado((v || "activos") as EstadoFiltro)
            setPage(1)
          }}
          options={ESTADO_OPTIONS}
        />
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Trabajador</TableHead>
              <TableHead>Usuario</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Sucursal</TableHead>
              <TableHead>Último ingreso</TableHead>
              <TableHead className="text-center">Activo</TableHead>
              <TableHead className="w-20" />
            </TableRow>
          </TableHeader>
          <TableBody>{cuerpo}</TableBody>
        </Table>
      </div>

      {meta && meta.last_page > 1 && (
        <DataPagination
          page={meta.current_page}
          lastPage={meta.last_page}
          from={meta.from}
          to={meta.to}
          total={meta.total}
          onPageChange={setPage}
          disabled={trabajadores.isFetching}
        />
      )}

      <TrabajadorFormDialog open={formOpen} onOpenChange={setFormOpen} trabajador={editando} />
      <RestablecerPasswordDialog
        trabajador={restableciendo}
        onOpenChange={(open) => {
          if (!open) setRestableciendo(null)
        }}
      />
    </div>
  )
}
