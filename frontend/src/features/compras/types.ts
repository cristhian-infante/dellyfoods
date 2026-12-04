/** Tipos del módulo Compras. Reflejan CompraResource del backend. */
import type { MetodoPago } from "@/features/caja/types"
import type { UnidadMedida } from "@/features/productos/types"
import type { TipoDocumento } from "@/features/ventas/types"

export type TipoComprobanteCompra = "factura" | "boleta" | "nota_venta" | "sin_comprobante"
export type CondicionPago = "contado" | "credito"
export type EstadoCompra = "registrada" | "anulada"

export interface DetalleCompra {
  id: number
  producto_id: number
  producto: string | null
  sku: string | null
  unidad: UnidadMedida | null
  cantidad: number
  /** Con IGV incluido. */
  costo_unitario: number
  subtotal: number
}

export interface Compra {
  id: number
  sucursal?: { id: number; nombre: string }
  proveedor?: { id: number; nombre: string; tipo_documento: TipoDocumento | null; numero_documento: string | null } | null
  tipo_comprobante: TipoComprobanteCompra
  serie_comprobante: string | null
  numero_comprobante: string | null
  /** "F001-123" o "Compra #5". */
  documento: string
  condicion_pago: CondicionPago
  metodo_pago: MetodoPago | null
  pagado_desde_caja: boolean
  subtotal: number
  igv: number
  total: number
  /** "YYYY-MM-DD" */
  fecha_compra: string
  fecha_vencimiento: string | null
  estado: EstadoCompra
  pagada: boolean
  pagada_en: string | null
  registrada_por?: string | null
  pagada_por?: string | null
  anulada_en: string | null
  anulada_por?: string | null
  motivo_anulacion: string | null
  observaciones: string | null
  items_count?: number
  detalles?: DetalleCompra[]
  creada_en: string | null
}

export interface CompraFiltros {
  sucursal_id?: number
  proveedor_id?: number
  estado?: EstadoCompra
  por_pagar?: boolean
  desde?: string
  hasta?: string
  q?: string
  page?: number
  per_page?: number
}

export interface ResumenCompras {
  por_pagar_cantidad: number
  por_pagar_total: number
  vencidas_cantidad: number
}

export interface CompraPayload {
  sucursal_id?: number
  proveedor_id: number | null
  tipo_comprobante: TipoComprobanteCompra
  serie_comprobante: string | null
  numero_comprobante: string | null
  condicion_pago: CondicionPago
  metodo_pago: MetodoPago | null
  pagado_desde_caja: boolean
  fecha_compra: string
  fecha_vencimiento: string | null
  observaciones: string | null
  items: { producto_id: number; cantidad: number; costo_unitario: number }[]
}
