import { Badge } from "@/components/ui/badge"
import { formatFecha, hoyLocal } from "@/features/compras/constants"
import type { Compra } from "@/features/compras/types"

/** Anulada / Pagada / Por pagar (vence…) / Vencida. */
export function EstadoPagoBadge({ compra: c }: { compra: Compra }) {
  if (c.estado === "anulada") return <Badge variant="destructive">Anulada</Badge>
  if (c.pagada) return <Badge variant="secondary">Pagada</Badge>
  const vencida = c.fecha_vencimiento !== null && c.fecha_vencimiento < hoyLocal()
  return (
    <span className="flex flex-col items-start gap-0.5">
      <Badge variant={vencida ? "destructive" : "outline"}>{vencida ? "Vencida" : "Por pagar"}</Badge>
      {c.fecha_vencimiento && (
        <span className="text-xs text-muted-foreground">vence {formatFecha(c.fecha_vencimiento)}</span>
      )}
    </span>
  )
}
