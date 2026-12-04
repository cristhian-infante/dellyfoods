import type { CondicionPago, EstadoCompra, TipoComprobanteCompra } from "@/features/compras/types"
import { toOptions } from "@/features/productos/constants"

export const TIPO_COMPROBANTE_COMPRA_LABEL: Record<TipoComprobanteCompra, string> = {
  factura: "Factura",
  boleta: "Boleta",
  nota_venta: "Nota de venta",
  sin_comprobante: "Sin comprobante",
}

export const CONDICION_PAGO_LABEL: Record<CondicionPago, string> = {
  contado: "Contado",
  credito: "Crédito",
}

export const ESTADO_COMPRA_LABEL: Record<EstadoCompra, string> = {
  registrada: "Registrada",
  anulada: "Anulada",
}

export const TIPO_COMPROBANTE_COMPRA_OPTIONS = toOptions(TIPO_COMPROBANTE_COMPRA_LABEL)
export const ESTADO_COMPRA_OPTIONS = toOptions(ESTADO_COMPRA_LABEL)

/** Factura y boleta exigen proveedor y número (igual que CompraRequest). */
export const requiereProveedor = (tipo: TipoComprobanteCompra) => tipo === "factura" || tipo === "boleta"

export const TASA_IGV = 0.18

/** Fecha local "YYYY-MM-DD" (no UTC: de noche en Perú UTC ya es mañana). */
export function hoyLocal(fecha = new Date()): string {
  const y = fecha.getFullYear()
  const m = String(fecha.getMonth() + 1).padStart(2, "0")
  const d = String(fecha.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

/** "2026-12-04" → "04/12/2026" */
export function formatFecha(fecha: string | null | undefined): string {
  if (!fecha) return "—"
  const [y, m, d] = fecha.slice(0, 10).split("-")
  return `${d}/${m}/${y}`
}
