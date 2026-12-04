import { toOptions } from "@/features/productos/constants"
import type { EstadoVenta, TipoComprobante, TipoDocumento } from "@/features/ventas/types"

/** Igual que VentaService::BOLETA_MONTO_IDENTIFICACION: desde aquí la boleta exige documento. */
export const BOLETA_MONTO_IDENTIFICACION = 700

export const ESTADO_VENTA_LABEL: Record<EstadoVenta, string> = {
  pendiente_cobro: "Por cobrar",
  pagada: "Pagada",
  anulada: "Anulada",
}

export const TIPO_COMPROBANTE_LABEL: Record<TipoComprobante, string> = {
  ticket: "Ticket",
  boleta: "Boleta",
  factura: "Factura",
}

export const TIPO_DOCUMENTO_LABEL: Record<TipoDocumento, string> = {
  dni: "DNI",
  ruc: "RUC",
  ce: "Carné de extranjería",
  pasaporte: "Pasaporte",
}

export const ESTADO_VENTA_OPTIONS = toOptions(ESTADO_VENTA_LABEL)
export const TIPO_COMPROBANTE_OPTIONS = toOptions(TIPO_COMPROBANTE_LABEL)
export const TIPO_DOCUMENTO_OPTIONS = toOptions(TIPO_DOCUMENTO_LABEL)

/** Redondeo a céntimos para comparar montos sin errores de coma flotante. */
export function redondear(valor: number): number {
  return Math.round(valor * 100) / 100
}
