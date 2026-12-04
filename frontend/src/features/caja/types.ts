/** Tipos del módulo Caja. Reflejan app/Http/Resources/SesionCajaResource.php. */

export type MetodoPago = "efectivo" | "yape_plin" | "tarjeta" | "transferencia"
export type Turno = "manana" | "tarde"
export type EstadoSesionCaja = "abierta" | "cerrada"
export type TipoMovimientoCaja = "ingreso" | "egreso"
export type CategoriaMovimientoCaja =
  | "apertura"
  | "venta"
  | "compra"
  | "gasto"
  | "planilla"
  | "deposito"
  | "retiro"
  | "ajuste"

export interface SaldoMetodo {
  ingresos: number
  egresos: number
  saldo: number
}

export interface ArqueoCaja {
  metodo_pago: MetodoPago
  monto_sistema: number
  monto_declarado: number
  diferencia: number
}

export interface MovimientoCaja {
  id: number
  fecha: string | null
  tipo: TipoMovimientoCaja
  categoria: CategoriaMovimientoCaja
  metodo_pago: MetodoPago
  monto: number
  codigo_operacion: string | null
  descripcion: string | null
  usuario: string | null
}

export interface SesionCaja {
  id: number
  sucursal?: { id: number; nombre: string }
  turno: Turno
  fecha_sesion: string | null
  estado: EstadoSesionCaja
  monto_inicial: number
  abierta_en: string | null
  abierta_por?: string | null
  cerrada_en: string | null
  cerrada_por?: string | null
  efectivo_sistema: number | null
  efectivo_declarado: number | null
  diferencia_efectivo: number | null
  observaciones: string | null
  resumen?: Record<MetodoPago, SaldoMetodo>
  arqueos?: ArqueoCaja[]
  movimientos?: MovimientoCaja[]
}

export interface AbrirCajaPayload {
  sucursal_id?: number
  turno: Turno
  monto_inicial: number
  observaciones?: string | null
}

export interface CerrarCajaPayload {
  declarados: Record<MetodoPago, number>
  observaciones?: string | null
}
