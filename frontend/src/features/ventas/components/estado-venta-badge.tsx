import { Badge } from "@/components/ui/badge"
import { ESTADO_VENTA_LABEL } from "@/features/ventas/constants"
import type { EstadoVenta } from "@/features/ventas/types"

const VARIANTE: Record<EstadoVenta, "default" | "secondary" | "destructive"> = {
  pendiente_cobro: "secondary",
  pagada: "default",
  anulada: "destructive",
}

export function EstadoVentaBadge({ estado }: { estado: EstadoVenta }) {
  return <Badge variant={VARIANTE[estado]}>{ESTADO_VENTA_LABEL[estado]}</Badge>
}
