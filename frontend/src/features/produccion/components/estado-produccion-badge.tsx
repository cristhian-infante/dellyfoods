import { Badge } from "@/components/ui/badge"
import { ESTADO_PRODUCCION_LABEL } from "@/features/produccion/constants"
import type { EstadoProduccion } from "@/features/produccion/types"

const VARIANTE = {
  borrador: "outline",
  completada: "secondary",
  anulada: "destructive",
} as const satisfies Record<EstadoProduccion, "outline" | "secondary" | "destructive">

export function EstadoProduccionBadge({ estado }: { estado: EstadoProduccion }) {
  return <Badge variant={VARIANTE[estado]}>{ESTADO_PRODUCCION_LABEL[estado]}</Badge>
}
