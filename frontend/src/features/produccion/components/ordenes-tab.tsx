import { useState } from "react"
import { PlusIcon, SearchIcon } from "lucide-react"

import { DataPagination } from "@/components/shared/data-pagination"
import { OptionsSelect } from "@/components/shared/options-select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatFecha } from "@/features/compras/constants"
import { EstadoProduccionBadge } from "@/features/produccion/components/estado-produccion-badge"
import { ProduccionSheet } from "@/features/produccion/components/produccion-sheet"
import { ESTADO_PRODUCCION_OPTIONS, TURNO_LABEL, TURNO_OPTIONS } from "@/features/produccion/constants"
import { useProducciones } from "@/features/produccion/hooks/use-produccion"
import type { EstadoProduccion, Turno } from "@/features/produccion/types"
import { UNIDAD_LABEL } from "@/features/productos/constants"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { formatQuantity } from "@/lib/format"

/** Valor del select para "sin filtro" (OptionsSelect reserva "" para "sin selección"). */
const TODOS = "todos"

interface OrdenesTabProps {
  sucursalId?: number
  sucursalParam?: number
  habilitado: boolean
}

/** Órdenes de producción de la sucursal. */
export function OrdenesTab({ sucursalId, sucursalParam, habilitado }: OrdenesTabProps) {
  const [busqueda, setBusqueda] = useState("")
  const q = useDebouncedValue(busqueda.trim(), 300)
  const [estado, setEstado] = useState(TODOS)
  const [turno, setTurno] = useState(TODOS)
  const [page, setPage] = useState(1)
  const [abierta, setAbierta] = useState<number | "nueva" | null>(null)

  const producciones = useProducciones(
    {
      sucursal_id: sucursalParam,
      q: q || undefined,
      estado: estado === TODOS ? undefined : (estado as EstadoProduccion),
      turno: turno === TODOS ? undefined : (turno as Turno),
      page,
      per_page: 20,
    },
    habilitado
  )
  // Borradores pendientes (misma sucursal), para recordarlos arriba.
  const borradores = useProducciones({ sucursal_id: sucursalParam, estado: "borrador", per_page: 1 }, habilitado)
  const totalBorradores = borradores.data?.meta.total ?? 0

  const conFiltro = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(1)
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {totalBorradores > 0 && estado !== "borrador" && (
        <button
          type="button"
          onClick={() => conFiltro(setEstado)("borrador")}
          className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-left text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <span>
            <strong>{totalBorradores}</strong> orden(es) en borrador sin completar: aún no movieron stock.
          </span>
          <span className="ml-auto text-xs underline">Ver</span>
        </button>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-60">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busqueda}
            onChange={(e) => conFiltro(setBusqueda)(e.target.value)}
            placeholder="Buscar por producto"
            className="pl-8"
            aria-label="Buscar producciones"
          />
        </div>
        <OptionsSelect
          aria-label="Estado"
          className="w-40"
          value={estado}
          onValueChange={(v) => conFiltro(setEstado)(v || TODOS)}
          options={[{ value: TODOS, label: "Todos los estados" }, ...ESTADO_PRODUCCION_OPTIONS]}
        />
        <OptionsSelect
          aria-label="Turno"
          className="w-36"
          value={turno}
          onValueChange={(v) => conFiltro(setTurno)(v || TODOS)}
          options={[{ value: TODOS, label: "Ambos turnos" }, ...TURNO_OPTIONS]}
        />
        <Button onClick={() => setAbierta("nueva")}>
          <PlusIcon /> Nueva orden
        </Button>
      </div>

      {producciones.isPending ? (
        <Skeleton className="h-64" />
      ) : !producciones.data?.data.length ? (
        <p className="py-12 text-center text-sm text-muted-foreground">No hay órdenes de producción con estos filtros.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Orden</TableHead>
                <TableHead>Productos</TableHead>
                <TableHead>Registró</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {producciones.data.data.map((p) => (
                <TableRow key={p.id} className="cursor-pointer" onClick={() => setAbierta(p.id)}>
                  <TableCell className="whitespace-nowrap">
                    {formatFecha(p.fecha_produccion)}
                    <span className="block text-xs text-muted-foreground">{TURNO_LABEL[p.turno]}</span>
                  </TableCell>
                  <TableCell className="font-medium whitespace-nowrap">#{p.id}</TableCell>
                  <TableCell className="max-w-96 text-sm whitespace-normal">
                    {p.detalles
                      ?.map(
                        (d) => `${formatQuantity(d.cantidad_producida)} ${d.unidad ? UNIDAD_LABEL[d.unidad] : ""} ${d.producto}`
                      )
                      .join(" · ")}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.registrada_por ?? "—"}</TableCell>
                  <TableCell>
                    <EstadoProduccionBadge estado={p.estado} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {producciones.data && producciones.data.meta.last_page > 1 && (
        <DataPagination
          page={producciones.data.meta.current_page}
          lastPage={producciones.data.meta.last_page}
          from={producciones.data.meta.from}
          to={producciones.data.meta.to}
          total={producciones.data.meta.total}
          onPageChange={setPage}
          disabled={producciones.isFetching}
        />
      )}

      <ProduccionSheet
        abierta={abierta}
        onOpenChange={(open) => !open && setAbierta(null)}
        sucursalId={sucursalId}
        sucursalParam={sucursalParam}
      />
    </div>
  )
}
