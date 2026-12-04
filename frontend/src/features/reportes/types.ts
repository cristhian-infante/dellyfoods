/** Respuesta de GET /api/reportes/ventas (ReporteVentasService del backend). */
import type { MetodoPago } from "@/features/caja/types"
import type { UnidadMedida } from "@/features/productos/types"
import type { TipoComprobante } from "@/features/ventas/types"

export interface FiltrosReporte {
  desde: string
  hasta: string
  /** undefined = todas (solo el gerente). */
  sucursal_id?: number
}

type ConTotal = { total: number }

export interface ReporteVentas {
  desde: string
  hasta: string
  sucursal_id: number | null
  /** Por día hasta 62 días; con más, por mes. */
  agrupacion: "dia" | "mes"
  resumen: {
    total: number
    tickets: number
    ticket_promedio: number
    descuentos: number
    anuladas: { cantidad: number; total: number }
  }
  por_periodo: (ConTotal & { periodo: string; tickets: number })[]
  por_producto: (ConTotal & {
    producto_id: number
    nombre: string
    sku: string
    categoria: string | null
    unidad: UnidadMedida
    cantidad: number
    participacion: number
  })[]
  por_vendedor: (ConTotal & { user_id: number; nombre: string; tickets: number })[]
  por_cajero: (ConTotal & { user_id: number; nombre: string; tickets: number })[]
  por_metodo: (ConTotal & { metodo_pago: MetodoPago; pagos: number })[]
  por_comprobante: (ConTotal & { tipo_comprobante: TipoComprobante; cantidad: number })[]
  /** Solo con todas las sucursales. */
  por_sucursal: (ConTotal & { sucursal_id: number; nombre: string; tickets: number })[]
}
