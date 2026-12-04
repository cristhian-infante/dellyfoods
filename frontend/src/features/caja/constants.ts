import type { CategoriaMovimientoCaja, MetodoPago, Turno } from "@/features/caja/types"
import { toOptions } from "@/features/productos/constants"

export const METODOS_PAGO: readonly MetodoPago[] = ["efectivo", "yape_plin", "tarjeta", "transferencia"]

export const METODO_PAGO_LABEL: Record<MetodoPago, string> = {
  efectivo: "Efectivo",
  yape_plin: "Yape / Plin",
  tarjeta: "Tarjeta",
  transferencia: "Transferencia",
}

export const TURNO_LABEL: Record<Turno, string> = {
  manana: "Mañana",
  tarde: "Tarde",
}

export const CATEGORIA_MOVIMIENTO_LABEL: Record<CategoriaMovimientoCaja, string> = {
  apertura: "Apertura",
  venta: "Venta",
  compra: "Compra",
  gasto: "Gasto",
  planilla: "Planilla",
  deposito: "Depósito",
  retiro: "Retiro",
  ajuste: "Ajuste",
}

export const METODO_PAGO_OPTIONS = toOptions(METODO_PAGO_LABEL)
export const TURNO_OPTIONS = toOptions(TURNO_LABEL)

/** Turno sugerido según la hora local (antes de las 2 p. m. = mañana). */
export function turnoSugerido(fecha = new Date()): Turno {
  return fecha.getHours() < 14 ? "manana" : "tarde"
}
