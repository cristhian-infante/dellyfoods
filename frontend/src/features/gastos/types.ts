/** Tipos del módulo Gastos. Reflejan GastoResource del backend. */
import type { MetodoPago } from "@/features/caja/types"

export type CategoriaGasto =
  | "servicios"
  | "mantenimiento"
  | "limpieza"
  | "planilla"
  | "transporte"
  | "alquiler"
  | "otros"

export type EstadoGastoFiltro = "vigentes" | "anulados" | "todos"

export interface Gasto {
  id: number
  sucursal?: { id: number; nombre: string }
  categoria: CategoriaGasto
  descripcion: string
  monto: number
  metodo_pago: MetodoPago
  pagado_desde_caja: boolean
  /** "YYYY-MM-DD" */
  fecha_gasto: string
  numero_comprobante: string | null
  anulado: boolean
  anulado_en: string | null
  anulado_por?: string | null
  motivo_anulacion: string | null
  registrado_por?: string | null
  creado_en: string | null
}

export interface GastoFiltros {
  sucursal_id?: number
  categoria?: CategoriaGasto
  metodo_pago?: MetodoPago
  estado?: EstadoGastoFiltro
  desde?: string
  hasta?: string
  q?: string
  page?: number
  per_page?: number
}

export interface ResumenGastos {
  /** Solo gastos vigentes del periodo (sin filtrar por categoría ni estado). */
  total: number
  cantidad: number
  por_categoria: { categoria: CategoriaGasto; total: number; cantidad: number }[]
}

export interface GastoPayload {
  sucursal_id?: number
  categoria: CategoriaGasto
  descripcion: string
  monto: number
  metodo_pago: MetodoPago
  pagado_desde_caja: boolean
  fecha_gasto: string
  numero_comprobante: string | null
}
