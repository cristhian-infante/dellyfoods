import { useState } from "react"
import { PencilIcon, PlusIcon, SearchIcon } from "lucide-react"
import { Link } from "react-router-dom"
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
import { ESTADO_FILTRO_LABEL, toOptions } from "@/features/productos/constants"
import type { EstadoFiltro } from "@/features/productos/types"
import { ProveedorFormDialog } from "@/features/proveedores/components/proveedor-form-dialog"
import { useCambiarEstadoProveedor, useProveedores } from "@/features/proveedores/hooks/use-proveedores"
import type { Proveedor } from "@/features/proveedores/types"
import { TIPO_DOCUMENTO_LABEL } from "@/features/ventas/constants"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { getApiErrorMessage } from "@/lib/http"
import { PATHS } from "@/routes/paths"

const ESTADO_OPTIONS = toOptions(ESTADO_FILTRO_LABEL)

export default function ProveedoresPage() {
  const [busqueda, setBusqueda] = useState("")
  const q = useDebouncedValue(busqueda.trim(), 300)
  const [estado, setEstado] = useState<EstadoFiltro>("activos")
  const [page, setPage] = useState(1)
  const proveedores = useProveedores({ q: q || undefined, estado, page, per_page: 20 })
  const cambiarEstado = useCambiarEstadoProveedor()

  const [formOpen, setFormOpen] = useState(false)
  const [editando, setEditando] = useState<Proveedor | null>(null)

  const abrir = (proveedor: Proveedor | null) => {
    setEditando(proveedor)
    setFormOpen(true)
  }

  const alternarEstado = async (p: Proveedor) => {
    try {
      await cambiarEstado.mutateAsync({ id: p.id, activo: !p.activo })
      toast.success(`${p.nombre} ${p.activo ? "desactivado" : "activado"}.`)
    } catch (err) {
      toast.error(getApiErrorMessage(err, "No se pudo cambiar el estado."))
    }
  }

  const meta = proveedores.data?.meta
  const filas = proveedores.data?.data ?? []

  let cuerpo
  if (proveedores.isPending) {
    cuerpo = (
      <TableRow>
        <TableCell colSpan={6}>
          <Skeleton className="h-24" />
        </TableCell>
      </TableRow>
    )
  } else if (filas.length === 0) {
    cuerpo = (
      <TableRow>
        <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
          {q ? "Ningún proveedor coincide con la búsqueda." : "Aún no hay proveedores."}
        </TableCell>
      </TableRow>
    )
  } else {
    cuerpo = filas.map((p) => (
      <TableRow key={p.id} className={p.activo ? undefined : "text-muted-foreground"}>
        <TableCell className="font-medium">
          {p.nombre}
          {!p.activo && (
            <Badge variant="secondary" className="ml-2">
              Inactivo
            </Badge>
          )}
        </TableCell>
        <TableCell>
          {p.numero_documento
            ? `${p.tipo_documento ? TIPO_DOCUMENTO_LABEL[p.tipo_documento] : ""} ${p.numero_documento}`
            : "—"}
        </TableCell>
        <TableCell>
          <div>{p.contacto ?? "—"}</div>
          {p.telefono && <div className="text-xs text-muted-foreground">{p.telefono}</div>}
        </TableCell>
        <TableCell className="text-right">
          {p.compras_count ? (
            <Link to={`${PATHS.compras}?tab=historial&proveedor=${p.id}`} className="underline-offset-4 hover:underline">
              {p.compras_count}
            </Link>
          ) : (
            0
          )}
        </TableCell>
        <TableCell className="text-center">
          <Switch
            checked={p.activo}
            disabled={cambiarEstado.isPending}
            aria-label={p.activo ? `Desactivar ${p.nombre}` : `Activar ${p.nombre}`}
            onCheckedChange={() => void alternarEstado(p)}
          />
        </TableCell>
        <TableCell>
          <Button variant="ghost" size="icon-sm" aria-label={`Editar ${p.nombre}`} onClick={() => abrir(p)}>
            <PencilIcon />
          </Button>
        </TableCell>
      </TableRow>
    ))
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Proveedores"
        description="Directorio de proveedores. No se eliminan (sus compras los referencian): se desactivan."
        actions={
          <Button onClick={() => abrir(null)}>
            <PlusIcon /> Nuevo proveedor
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
            placeholder="Nombre, RUC o contacto"
            className="pl-8"
            aria-label="Buscar proveedores"
          />
        </div>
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
              <TableHead>Proveedor</TableHead>
              <TableHead>Documento</TableHead>
              <TableHead>Contacto</TableHead>
              <TableHead className="text-right">Compras</TableHead>
              <TableHead className="text-center">Activo</TableHead>
              <TableHead className="w-12" />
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
          disabled={proveedores.isFetching}
        />
      )}

      <ProveedorFormDialog open={formOpen} onOpenChange={setFormOpen} proveedor={editando} />
    </div>
  )
}
