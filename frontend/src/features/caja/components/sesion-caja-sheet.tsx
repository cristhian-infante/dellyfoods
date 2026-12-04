import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { MovimientosCajaTable } from "@/features/caja/components/movimientos-caja-table"
import { ResumenMetodos } from "@/features/caja/components/resumen-metodos"
import { METODO_PAGO_LABEL, TURNO_LABEL } from "@/features/caja/constants"
import { useSesionCaja } from "@/features/caja/hooks/use-caja"
import type { ArqueoCaja } from "@/features/caja/types"
import { useUltimoNoNulo } from "@/hooks/use-ultimo-no-nulo"
import { formatDateTime, formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

interface SesionCajaSheetProps {
  sesionId: number | null
  onOpenChange: (open: boolean) => void
}

/** Detalle de un turno de caja: arqueo por método y todos sus movimientos. */
export function SesionCajaSheet({ sesionId: seleccionada, onOpenChange }: SesionCajaSheetProps) {
  const sesionId = useUltimoNoNulo(seleccionada)
  const sesion = useSesionCaja(sesionId)
  const s = sesion.data

  return (
    <Sheet open={seleccionada !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle>Caja #{sesionId}</SheetTitle>
          <SheetDescription>
            {s
              ? `${s.sucursal?.nombre ?? ""} · Turno ${TURNO_LABEL[s.turno].toLowerCase()} · ${formatDateTime(s.abierta_en)}`
              : ""}
          </SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4">
          {!s ? (
            <Skeleton className="h-40" />
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <Dato label="Estado">
                  <Badge variant={s.estado === "abierta" ? "default" : "secondary"}>
                    {s.estado === "abierta" ? "Abierta" : "Cerrada"}
                  </Badge>
                </Dato>
                <Dato label="Abrió">{s.abierta_por ?? "—"}</Dato>
                <Dato label="Cerró">{s.cerrada_por ?? "—"}</Dato>
                <Dato label="Fondo inicial">{formatMoney(s.monto_inicial)}</Dato>
              </dl>

              {s.arqueos && s.arqueos.length > 0 ? (
                <ArqueoTable arqueos={s.arqueos} />
              ) : (
                s.resumen && <ResumenMetodos resumen={s.resumen} />
              )}

              {s.observaciones && (
                <p className="rounded-lg bg-muted p-3 text-sm whitespace-pre-line">{s.observaciones}</p>
              )}

              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">Movimientos</h3>
                <MovimientosCajaTable movimientos={s.movimientos ?? []} />
              </section>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function Dato({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  )
}

function ArqueoTable({ arqueos }: { arqueos: ArqueoCaja[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Método</TableHead>
            <TableHead className="text-right">Sistema</TableHead>
            <TableHead className="text-right">Contado</TableHead>
            <TableHead className="text-right">Diferencia</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {arqueos.map((a) => (
            <TableRow key={a.metodo_pago}>
              <TableCell>{METODO_PAGO_LABEL[a.metodo_pago]}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(a.monto_sistema)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(a.monto_declarado)}</TableCell>
              <TableCell className="text-right">
                <Diferencia valor={a.diferencia} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

/** Diferencia de arqueo: verde si cuadra, rojo si falta, ámbar si sobra. */
export function Diferencia({ valor }: { valor: number | null }) {
  if (valor === null) return <span className="text-muted-foreground">—</span>
  const cuadra = Math.abs(valor) < 0.005
  return (
    <span
      className={cn(
        "font-medium tabular-nums",
        cuadra
          ? "text-emerald-600 dark:text-emerald-400"
          : valor < 0
            ? "text-destructive"
            : "text-amber-600 dark:text-amber-400"
      )}
    >
      {cuadra ? "Cuadra" : `${valor < 0 ? "−" : "+"} ${formatMoney(Math.abs(valor))}`}
    </span>
  )
}
