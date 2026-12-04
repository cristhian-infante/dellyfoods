/** Tipos del módulo Ventas. Reflejan VentaResource / ClienteResource del backend. */
import type { MetodoPago } from "@/features/caja/types"
import type { AfectacionIgv, UnidadMedida } from "@/features/productos/types"

export type EstadoVenta = "pendiente_cobro" | "pagada" | "anulada"
export type TipoComprobante = "ticket" | "boleta" | "factura"
export type TipoDocumento = "dni" | "ruc" | "ce" | "pasaporte"

export interface DetalleVenta {
  id: number
  producto_id: number
  descripcion: string
  unidad: UnidadMedida
  cantidad: number
  precio_unitario: number
  afectacion_igv: AfectacionIgv
  igv: number
  subtotal: number
}

export interface PagoVenta {
  id: number
  metodo_pago: MetodoPago
  monto: number
  monto_recibido: number | null
  vuelto: number
  codigo_operacion: string | null
}

export interface ClienteVenta {
  id: number | null
  doc_tipo: TipoDocumento | null
  doc_numero: string | null
  nombre: string | null
  direccion: string | null
}

export interface Venta {
  id: number
  sucursal?: { id: number; nombre: string; direccion?: string | null; telefono?: string | null }
  estado: EstadoVenta
  tipo_comprobante: TipoComprobante
  serie: string | null
  numero: number | null
  /** "B001-00000023"; `null` mientras el pedido no se cobra. */
  comprobante: string | null
  vendedor_id: number
  vendedor?: string | null
  cajero?: string | null
  cliente: ClienteVenta
  op_gravada: number
  op_exonerada: number
  op_inafecta: number
  igv: number
  descuento: number
  total: number
  items_count?: number
  detalles?: DetalleVenta[]
  pagos?: PagoVenta[]
  observaciones: string | null
  creada_en: string | null
  emitida_en: string | null
  anulada_en: string | null
  anulada_por?: string | null
  motivo_anulacion: string | null
}

export interface Cliente {
  id: number
  tipo_documento: TipoDocumento
  numero_documento: string
  nombre: string
  direccion: string | null
  telefono: string | null
  correo: string | null
  activo: boolean
}

export interface VentaFiltros {
  estado?: EstadoVenta
  tipo_comprobante?: TipoComprobante
  sucursal_id?: number
  q?: string
  mios?: boolean
  page?: number
  per_page?: number
}

export interface PedidoPayload {
  sucursal_id?: number
  items: { producto_id: number; cantidad: number }[]
  observaciones?: string | null
}

export interface PagoPayload {
  metodo_pago: MetodoPago
  monto: number
  monto_recibido?: number
  codigo_operacion?: string
}

export interface CobroPayload {
  tipo_comprobante: TipoComprobante
  cliente_doc_tipo?: TipoDocumento
  cliente_doc_numero?: string
  cliente_nombre?: string
  cliente_direccion?: string
  pagos: PagoPayload[]
}
