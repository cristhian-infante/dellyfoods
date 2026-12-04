import type { CategoriaGasto } from "@/features/gastos/types"
import { toOptions } from "@/features/productos/constants"

/** Mismas categorías que App\Enums\CategoriaGasto. */
export const CATEGORIA_GASTO_LABEL: Record<CategoriaGasto, string> = {
  servicios: "Servicios (luz, agua, internet)",
  mantenimiento: "Mantenimiento",
  limpieza: "Limpieza",
  planilla: "Planilla / pagos al personal",
  transporte: "Transporte",
  alquiler: "Alquiler",
  otros: "Otros",
}

/** Etiqueta corta para tablas y chips. */
export const CATEGORIA_GASTO_CORTA: Record<CategoriaGasto, string> = {
  servicios: "Servicios",
  mantenimiento: "Mantenimiento",
  limpieza: "Limpieza",
  planilla: "Planilla",
  transporte: "Transporte",
  alquiler: "Alquiler",
  otros: "Otros",
}

export const CATEGORIA_GASTO_OPTIONS = toOptions(CATEGORIA_GASTO_LABEL)

/** Primer día del mes local "YYYY-MM-01". */
export function inicioDeMes(fecha = new Date()): string {
  const y = fecha.getFullYear()
  const m = String(fecha.getMonth() + 1).padStart(2, "0")
  return `${y}-${m}-01`
}
