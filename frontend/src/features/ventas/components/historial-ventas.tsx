import { useState } from "react"
import { SearchIcon } from "lucide-react"

import { DataPagination } from "@/components/shared/data-pagination"
import { OptionsSelect } from "@/components/shared/options-select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EstadoVentaBadge } from "@/features/ventas/components/estado-venta-badge"
import { VentaDetalleSheet } from "@/features/ventas/components/venta-detalle-sheet"
import { ESTADO_VENTA_OPTIONS, TIPO_COMPROBANTE_LABEL, TIPO_COMPROBANTE_OPTIONS } from "@/features/ventas/constants"
import { useVentas } from "@/features/ventas/hooks/use-ventas"
import type { EstadoVenta, TipoComprobante } from "@/features/ventas/types"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { formatDateTime, formatMoney } from "@/lib/format"

/** Valor del select para "sin filtro" (OptionsSelect reserva "" para "sin selección"). */
const TODOS = "todos"

interface HistorialVentasProps {
  sucursalId?: number
  habilitado: boolean
  /** Vendedor: muestra el interruptor "Solo mis pedidos" (activo por defecto). */
  esVendedor: boolean
}

/** Ventas y pedidos de la sucursal con búsqueda por cliente o número de comprobante. */
export function HistorialVentas({ sucursalId, habilitado, esVendedor }: HistorialVentasProps) {
  const [busqueda, setBusqueda] = useState("")
  const q = useDebouncedValue(busqueda.trim(), 300)
  const [estado, setEstado] = useState(TODOS)
  const [tipo, setTipo] = useState(TODOS)
  const [mios, setMios] = useState(esVendedor)
  const [page, setPage] = useState(1)
  const [seleccionada, setSeleccionada] = useState<number | null>(null)

  const ventas = useVentas(
    {
      sucursal_id: sucursalId,
      q: q || undefined,
      estado: estado === TODOS ? undefined : (estado as EstadoVenta),
      tipo_comprobante: tipo === TODOS ? undefined : (tipo as TipoComprobante),
      mios,
      page,
      per_page: 20,
    },
    { enabled: habilitado }
  )

  const conFiltro = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(1)
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-60">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busqueda}
            onChange={(e) => conFiltro(setBusqueda)(e.target.value)}
            placeholder="Cliente, DNI/RUC o comprobante (B001-23)"
            className="pl-8"
            aria-label="Buscar ventas"
          />
        </div>
        <OptionsSelect
          aria-label="Estado"
          className="w-40"
          value={estado}
          onValueChange={(v) => conFiltro(setEstado)(v || TODOS)}
          options={[{ value: TODOS, label: "Todos los estados" }, ...ESTADO_VENTA_OPTIONS]}
        />
        <OptionsSelect
          aria-label="Comprobante"
          className="w-44"
          value={tipo}
          onValueChange={(v) => conFiltro(setTipo)(v || TODOS)}
          options={[{ value: TODOS, label: "Todos los comprobantes" }, ...TIPO_COMPROBANTE_OPTIONS]}
        />
        {esVendedor && (
          <div className="flex items-center gap-2">
            <Switch id="solo-mios" checked={mios} onCheckedChange={conFiltro(setMios)} />
            <Label htmlFor="solo-mios">Solo mis pedidos</Label>
          </div>
        )}
      </div>

      {ventas.isPending ? (
        <Skeleton className="h-64" />
      ) : !ventas.data?.data.length ? (
        <p className="py-12 text-center text-sm text-muted-foreground">No hay ventas con estos filtros.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Comprobante</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Vendedor</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ventas.data.data.map((v) => (
                <TableRow key={v.id} className="cursor-pointer" onClick={() => setSeleccionada(v.id)}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {formatDateTime(v.emitida_en ?? v.creada_en)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {v.comprobante ? (
                      <>
                        <span className="font-medium">{v.comprobante}</span>
                        <span className="block text-xs text-muted-foreground">
                          {TIPO_COMPROBANTE_LABEL[v.tipo_comprobante]}
                        </span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">Pedido #{v.id}</span>
                    )}
                  </TableCell>
                  <TableCell className="max-w-56 truncate">{v.cliente.nombre ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{v.vendedor ?? "—"}</TableCell>
                  <TableCell>
                    <EstadoVentaBadge estado={v.estado} />
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatMoney(v.total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {ventas.data && ventas.data.meta.last_page > 1 && (
        <DataPagination
          page={ventas.data.meta.current_page}
          lastPage={ventas.data.meta.last_page}
          from={ventas.data.meta.from}
          to={ventas.data.meta.to}
          total={ventas.data.meta.total}
          onPageChange={setPage}
          disabled={ventas.isFetching}
        />
      )}

      <VentaDetalleSheet ventaId={seleccionada} onOpenChange={(open) => !open && setSeleccionada(null)} />
    </div>
  )
}
