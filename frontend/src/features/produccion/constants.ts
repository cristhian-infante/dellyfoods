import type { EstadoProduccion, Turno } from "@/features/produccion/types"
import { toOptions } from "@/features/productos/constants"

export const TURNO_LABEL: Record<Turno, string> = {
  manana: "Mañana",
  tarde: "Tarde",
}

export const ESTADO_PRODUCCION_LABEL: Record<EstadoProduccion, string> = {
  borrador: "Borrador",
  completada: "Completada",
  anulada: "Anulada",
}

export const TURNO_OPTIONS = toOptions(TURNO_LABEL)
export const ESTADO_PRODUCCION_OPTIONS = toOptions(ESTADO_PRODUCCION_LABEL)

/** Turno sugerido según la hora local (antes de las 13:00, mañana). */
export const turnoActual = (fecha = new Date()): Turno => (fecha.getHours() < 13 ? "manana" : "tarde")

/** Igual que el backend: cantidad del insumo × cantidad producida / rendimiento, a 4 decimales. */
export function cantidadTeorica(cantidadReceta: number, cantidadProducida: number, rendimiento: number): number {
  if (!(rendimiento > 0)) return 0
  return Math.round(((cantidadReceta * cantidadProducida) / rendimiento) * 10_000) / 10_000
}
