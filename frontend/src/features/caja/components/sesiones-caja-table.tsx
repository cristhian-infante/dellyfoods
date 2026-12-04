import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Diferencia } from "@/features/caja/components/sesion-caja-sheet"
import { TURNO_LABEL } from "@/features/caja/constants"
import type { SesionCaja } from "@/features/caja/types"
import { formatDateTime, formatMoney } from "@/lib/format"

interface SesionesCajaTableProps {
  sesiones: SesionCaja[] | undefined
  isPending: boolean
  mostrarSucursal: boolean
  onSelect: (sesion: SesionCaja) => void
}

/** Historial de turnos de caja. Clic en una fila abre el detalle. */
export function SesionesCajaTable({ sesiones, isPending, mostrarSucursal, onSelect }: SesionesCajaTableProps) {
  if (isPending) return <Skeleton className="h-48" />
  if (!sesiones?.length) {
    return <p className="py-10 text-center text-sm text-muted-foreground">No hay cajas registradas.</p>
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Apertura</TableHead>
            <TableHead>Turno</TableHead>
            {mostrarSucursal && <TableHead>Sucursal</TableHead>}
            <TableHead>Cajero</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="text-right">Efectivo sistema</TableHead>
            <TableHead className="text-right">Efectivo contado</TableHead>
            <TableHead className="text-right">Diferencia</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sesiones.map((s) => (
            <TableRow key={s.id} className="cursor-pointer" onClick={() => onSelect(s)}>
              <TableCell className="whitespace-nowrap">{formatDateTime(s.abierta_en)}</TableCell>
              <TableCell>{TURNO_LABEL[s.turno]}</TableCell>
              {mostrarSucursal && <TableCell>{s.sucursal?.nombre ?? "—"}</TableCell>}
              <TableCell>{s.abierta_por ?? "—"}</TableCell>
              <TableCell>
                <Badge variant={s.estado === "abierta" ? "default" : "secondary"}>
                  {s.estado === "abierta" ? "Abierta" : "Cerrada"}
                </Badge>
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(s.efectivo_sistema)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(s.efectivo_declarado)}</TableCell>
              <TableCell className="text-right">
                <Diferencia valor={s.diferencia_efectivo} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
