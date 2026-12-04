import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { CATEGORIA_MOVIMIENTO_LABEL, METODO_PAGO_LABEL } from "@/features/caja/constants"
import type { MovimientoCaja } from "@/features/caja/types"
import { formatDateTime, formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Ingresos y egresos de una sesión de caja (más recientes primero). */
export function MovimientosCajaTable({ movimientos }: { movimientos: MovimientoCaja[] }) {
  if (movimientos.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">Todavía no hay movimientos.</p>
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Hora</TableHead>
            <TableHead>Concepto</TableHead>
            <TableHead>Método</TableHead>
            <TableHead>Usuario</TableHead>
            <TableHead className="text-right">Monto</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {movimientos.map((m) => (
            <TableRow key={m.id}>
              <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(m.fecha)}</TableCell>
              <TableCell>
                <div className="flex flex-col">
                  <span className="flex items-center gap-2">
                    {CATEGORIA_MOVIMIENTO_LABEL[m.categoria]}
                    {m.tipo === "egreso" && <Badge variant="destructive">Egreso</Badge>}
                  </span>
                  {m.descripcion && <span className="text-xs text-muted-foreground">{m.descripcion}</span>}
                </div>
              </TableCell>
              <TableCell>
                {METODO_PAGO_LABEL[m.metodo_pago]}
                {m.codigo_operacion && (
                  <span className="block text-xs text-muted-foreground">Op. {m.codigo_operacion}</span>
                )}
              </TableCell>
              <TableCell className="text-muted-foreground">{m.usuario ?? "—"}</TableCell>
              <TableCell
                className={cn("text-right font-medium tabular-nums", m.tipo === "egreso" && "text-destructive")}
              >
                {m.tipo === "egreso" ? "− " : ""}
                {formatMoney(m.monto)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
