import { useState } from "react"

import { DataPagination } from "@/components/shared/data-pagination"
import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { MOTIVO_LABEL, UNIDAD_LABEL } from "@/features/productos/constants"
import { useMovimientos, useProducto } from "@/features/productos/hooks/use-productos"
import type { Producto } from "@/features/productos/types"
import { formatDateTime, formatQuantity } from "@/lib/format"

interface KardexSheetProps {
  producto: Producto | null
  onOpenChange: (open: boolean) => void
}

/** Stock por sucursal + historial de movimientos (kardex) de un producto. */
export function KardexSheet({ producto, onOpenChange }: KardexSheetProps) {
  return (
    <Sheet open={producto !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>Kardex</SheetTitle>
          <SheetDescription>{producto ? `${producto.sku} · ${producto.nombre}` : ""}</SheetDescription>
        </SheetHeader>
        {producto && <KardexContent key={producto.id} producto={producto} />}
      </SheetContent>
    </Sheet>
  )
}

function KardexContent({ producto }: { producto: Producto }) {
  const [page, setPage] = useState(1)
  const detalle = useProducto(producto.id)
  const movimientos = useMovimientos(producto.id, { page })
  const unidad = UNIDAD_LABEL[producto.unidad].toLowerCase()

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
      <section className="grid gap-2 sm:grid-cols-2">
        {detalle.isPending ? (
          <Skeleton className="h-16" />
        ) : detalle.data?.stocks?.length ? (
          detalle.data.stocks.map((s) => (
            <div key={s.sucursal_id} className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">{s.sucursal}</p>
              <p className="text-lg font-semibold tabular-nums">
                {formatQuantity(s.cantidad)} <span className="text-sm font-normal">{unidad}</span>
              </p>
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">Sin stock registrado todavía.</p>
        )}
      </section>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Fecha</TableHead>
            <TableHead>Motivo</TableHead>
            <TableHead className="text-right">Cantidad</TableHead>
            <TableHead className="text-right">Saldo</TableHead>
            <TableHead>Usuario</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {movimientos.isPending ? (
            <TableRow>
              <TableCell colSpan={5}>
                <Skeleton className="h-6" />
              </TableCell>
            </TableRow>
          ) : movimientos.isError ? (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-destructive">
                No se pudo cargar el kardex.
              </TableCell>
            </TableRow>
          ) : movimientos.data.data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-muted-foreground">
                Sin movimientos.
              </TableCell>
            </TableRow>
          ) : (
            movimientos.data.data.map((m) => (
              <TableRow key={m.id}>
                <TableCell className="whitespace-nowrap">
                  {formatDateTime(m.fecha)}
                  <div className="text-xs text-muted-foreground">{m.sucursal?.nombre}</div>
                </TableCell>
                <TableCell>
                  {MOTIVO_LABEL[m.motivo]}
                  {m.observaciones && (
                    <div className="max-w-56 truncate text-xs text-muted-foreground" title={m.observaciones}>
                      {m.observaciones}
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  <Badge variant={m.tipo === "salida" ? "destructive" : "secondary"}>
                    {m.tipo === "salida" ? "−" : "+"}
                    {formatQuantity(m.cantidad)}
                  </Badge>
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatQuantity(m.saldo_posterior)}
                </TableCell>
                <TableCell className="text-muted-foreground">{m.usuario?.nombre ?? "—"}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {movimientos.data && movimientos.data.meta.last_page > 1 && (
        <DataPagination
          page={movimientos.data.meta.current_page}
          lastPage={movimientos.data.meta.last_page}
          from={movimientos.data.meta.from}
          to={movimientos.data.meta.to}
          total={movimientos.data.meta.total}
          onPageChange={setPage}
          disabled={movimientos.isFetching}
        />
      )}
    </div>
  )
}
