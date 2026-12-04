import { useState } from "react"
import { PencilIcon, PlusIcon, SearchIcon } from "lucide-react"
import { toast } from "sonner"

import { DataPagination } from "@/components/shared/data-pagination"
import { OptionsSelect } from "@/components/shared/options-select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { RecetaFormDialog } from "@/features/produccion/components/receta-form-dialog"
import { useCambiarEstadoReceta, useRecetas } from "@/features/produccion/hooks/use-produccion"
import type { Receta, RecetaFiltros } from "@/features/produccion/types"
import { UNIDAD_LABEL } from "@/features/productos/constants"
import { formatConContenido } from "@/features/productos/contenido"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { formatCosto, formatQuantity } from "@/lib/format"
import { getApiErrorMessage } from "@/lib/http"

const ESTADO_OPTIONS = [
  { value: "activos", label: "Activas" },
  { value: "inactivos", label: "Inactivas" },
  { value: "todos", label: "Todas" },
]

/** Recetas (iguales para todas las sucursales). */
export function RecetasTab() {
  const [busqueda, setBusqueda] = useState("")
  const q = useDebouncedValue(busqueda.trim(), 300)
  const [estado, setEstado] = useState<NonNullable<RecetaFiltros["estado"]>>("activos")
  const [page, setPage] = useState(1)
  const [editando, setEditando] = useState<Receta | "nueva" | null>(null)
  const recetas = useRecetas({ q: q || undefined, estado, page, per_page: 20 })
  const cambiarEstado = useCambiarEstadoReceta()

  const alternar = async (r: Receta) => {
    try {
      await cambiarEstado.mutateAsync({ id: r.id, activo: !r.activo })
      toast.success(r.activo ? `Receta "${r.nombre}" desactivada.` : `Receta "${r.nombre}" activada.`)
    } catch (err) {
      toast.error(getApiErrorMessage(err, "No se pudo cambiar el estado."))
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-60">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busqueda}
            onChange={(e) => {
              setBusqueda(e.target.value)
              setPage(1)
            }}
            placeholder="Buscar receta o producto"
            className="pl-8"
            aria-label="Buscar recetas"
          />
        </div>
        <OptionsSelect
          aria-label="Estado"
          className="w-36"
          value={estado}
          onValueChange={(v) => {
            setEstado((v || "activos") as NonNullable<RecetaFiltros["estado"]>)
            setPage(1)
          }}
          options={ESTADO_OPTIONS}
        />
        <Button onClick={() => setEditando("nueva")}>
          <PlusIcon /> Nueva receta
        </Button>
      </div>

      {recetas.isPending ? (
        <Skeleton className="h-64" />
      ) : !recetas.data?.data.length ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          {estado === "activos" && !q ? "Aún no hay recetas. Crea la primera." : "No hay recetas con estos filtros."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Receta</TableHead>
                <TableHead>Rinde</TableHead>
                <TableHead>Insumos</TableHead>
                <TableHead className="text-right">Costo estimado</TableHead>
                <TableHead>Activa</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {recetas.data.data.map((r) => (
                <TableRow key={r.id} className={r.activo ? "" : "opacity-60"}>
                  <TableCell>
                    <span className="font-medium">{r.nombre}</span>
                    <span className="block text-xs text-muted-foreground">{r.producto?.nombre}</span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {formatQuantity(r.cantidad_rendimiento)} {r.producto ? UNIDAD_LABEL[r.producto.unidad] : ""}
                  </TableCell>
                  <TableCell className="max-w-72 text-sm whitespace-normal text-muted-foreground">
                    {r.insumos
                      ?.map((i) => `${i.insumo} (${formatConContenido(i.cantidad, i)})`)
                      .join(", ")}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    {formatCosto(r.costo_unitario_estimado)}
                    <span className="block text-xs text-muted-foreground">
                      por {r.producto ? UNIDAD_LABEL[r.producto.unidad] : "und"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={r.activo}
                      onCheckedChange={() => void alternar(r)}
                      aria-label={`Receta ${r.nombre} activa`}
                    />
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon-sm" aria-label={`Editar ${r.nombre}`} onClick={() => setEditando(r)}>
                      <PencilIcon />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {recetas.data && recetas.data.meta.last_page > 1 && (
        <DataPagination
          page={recetas.data.meta.current_page}
          lastPage={recetas.data.meta.last_page}
          from={recetas.data.meta.from}
          to={recetas.data.meta.to}
          total={recetas.data.meta.total}
          onPageChange={setPage}
          disabled={recetas.isFetching}
        />
      )}

      <RecetaFormDialog receta={editando} onOpenChange={(open) => !open && setEditando(null)} />
    </div>
  )
}
