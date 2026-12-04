import { useState } from "react"
import { useSearchParams } from "react-router-dom"
import { AlertTriangleIcon, SearchIcon } from "lucide-react"

import { DataPagination } from "@/components/shared/data-pagination"
import { OptionsSelect } from "@/components/shared/options-select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { CompraDetalleSheet } from "@/features/compras/components/compra-detalle-sheet"
import { EstadoPagoBadge } from "@/features/compras/components/estado-pago-badge"
import {
  ESTADO_COMPRA_OPTIONS,
  formatFecha,
  TIPO_COMPROBANTE_COMPRA_LABEL,
} from "@/features/compras/constants"
import { useCompras } from "@/features/compras/hooks/use-compras"
import type { EstadoCompra } from "@/features/compras/types"
import { useProveedoresActivos } from "@/features/proveedores/hooks/use-proveedores"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { formatMoney } from "@/lib/format"

/** Valor del select para "sin filtro" (OptionsSelect reserva "" para "sin selección"). */
const TODOS = "todos"

interface HistorialComprasProps {
  sucursalId?: number
  habilitado: boolean
}

/** Compras registradas, con filtro de "por pagar" para las de crédito. */
export function HistorialCompras({ sucursalId, habilitado }: HistorialComprasProps) {
  const [searchParams, setSearchParams] = useSearchParams()
  const proveedor = searchParams.get("proveedor") ?? TODOS
  const [busqueda, setBusqueda] = useState("")
  const q = useDebouncedValue(busqueda.trim(), 300)
  const [estado, setEstado] = useState(TODOS)
  const [porPagar, setPorPagar] = useState(false)
  const [page, setPage] = useState(1)
  const [seleccionada, setSeleccionada] = useState<number | null>(null)
  const proveedores = useProveedoresActivos()

  const compras = useCompras(
    {
      sucursal_id: sucursalId,
      q: q || undefined,
      estado: estado === TODOS ? undefined : (estado as EstadoCompra),
      proveedor_id: proveedor === TODOS ? undefined : Number(proveedor),
      por_pagar: porPagar || undefined,
      page,
      per_page: 20,
    },
    habilitado
  )

  const conFiltro = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(1)
  }
  const setProveedor = (v: string) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (v && v !== TODOS) next.set("proveedor", v)
        else next.delete("proveedor")
        return next
      },
      { replace: true }
    )

  const resumen = compras.data?.resumen

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {resumen && resumen.por_pagar_cantidad > 0 && (
        <button
          type="button"
          onClick={() => conFiltro(setPorPagar)(true)}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-left text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertTriangleIcon className="size-4 shrink-0" aria-hidden />
          <span>
            <strong>{resumen.por_pagar_cantidad}</strong> compra(s) al crédito por pagar ·{" "}
            <strong>{formatMoney(resumen.por_pagar_total)}</strong>
            {resumen.vencidas_cantidad > 0 && (
              <span className="font-semibold text-destructive"> · {resumen.vencidas_cantidad} vencida(s)</span>
            )}
          </span>
          {!porPagar && <span className="ml-auto text-xs underline">Ver</span>}
        </button>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-60">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busqueda}
            onChange={(e) => conFiltro(setBusqueda)(e.target.value)}
            placeholder="Proveedor, RUC o comprobante (F001-123)"
            className="pl-8"
            aria-label="Buscar compras"
          />
        </div>
        <OptionsSelect
          aria-label="Proveedor"
          className="w-56"
          value={proveedor}
          onValueChange={(v) => conFiltro(setProveedor)(v || TODOS)}
          options={[
            { value: TODOS, label: "Todos los proveedores" },
            ...(proveedores.data ?? []).map((p) => ({ value: String(p.id), label: p.nombre })),
          ]}
        />
        <OptionsSelect
          aria-label="Estado"
          className="w-40"
          value={estado}
          onValueChange={(v) => conFiltro(setEstado)(v || TODOS)}
          options={[{ value: TODOS, label: "Todos los estados" }, ...ESTADO_COMPRA_OPTIONS]}
        />
        <div className="flex items-center gap-2">
          <Switch id="solo-por-pagar" checked={porPagar} onCheckedChange={conFiltro(setPorPagar)} />
          <Label htmlFor="solo-por-pagar">Solo por pagar</Label>
        </div>
      </div>

      {compras.isPending ? (
        <Skeleton className="h-64" />
      ) : !compras.data?.data.length ? (
        <p className="py-12 text-center text-sm text-muted-foreground">No hay compras con estos filtros.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Comprobante</TableHead>
                <TableHead>Proveedor</TableHead>
                <TableHead>Pago</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {compras.data.data.map((c) => (
                <TableRow key={c.id} className="cursor-pointer" onClick={() => setSeleccionada(c.id)}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {formatFecha(c.fecha_compra)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span className="font-medium">{c.documento}</span>
                    <span className="block text-xs text-muted-foreground">
                      {TIPO_COMPROBANTE_COMPRA_LABEL[c.tipo_comprobante]}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-64 truncate">{c.proveedor?.nombre ?? "—"}</TableCell>
                  <TableCell>
                    <EstadoPagoBadge compra={c} />
                  </TableCell>
                  <TableCell
                    className={`text-right font-medium tabular-nums ${c.estado === "anulada" ? "text-muted-foreground line-through" : ""}`}
                  >
                    {formatMoney(c.total)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {compras.data && compras.data.meta.last_page > 1 && (
        <DataPagination
          page={compras.data.meta.current_page}
          lastPage={compras.data.meta.last_page}
          from={compras.data.meta.from}
          to={compras.data.meta.to}
          total={compras.data.meta.total}
          onPageChange={setPage}
          disabled={compras.isFetching}
        />
      )}

      <CompraDetalleSheet compraId={seleccionada} onOpenChange={(open) => !open && setSeleccionada(null)} />
    </div>
  )
}
