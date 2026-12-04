/** Tipos del módulo Producción. Reflejan RecetaResource y ProduccionResource del backend. */
import type { UnidadContenido, UnidadMedida } from "@/features/productos/types"

export type Turno = "manana" | "tarde"
export type EstadoProduccion = "borrador" | "completada" | "anulada"

export interface InsumoReceta {
  id: number
  insumo_producto_id: number
  insumo: string | null
  sku: string | null
  unidad: UnidadMedida | null
  /** 1 unidad del insumo = contenido_cantidad contenido_unidad (ej. 1 saco = 50 kg). */
  contenido_cantidad: number | null
  contenido_unidad: UnidadContenido | null
  /** Costo actual del insumo. */
  costo_unitario: number | null
  /** En la unidad del insumo, para todo el rendimiento. */
  cantidad: number
}

export interface Receta {
  id: number
  producto_id: number
  producto?: { id: number; nombre: string; sku: string; unidad: UnidadMedida }
  nombre: string
  descripcion: string | null
  /** Unidades del producto que salen con esta receta. */
  cantidad_rendimiento: number
  activo: boolean
  costo_unitario_estimado?: number
  insumos?: InsumoReceta[]
  actualizada_en: string | null
}

export interface RecetaPayload {
  producto_id: number
  nombre: string
  descripcion: string | null
  cantidad_rendimiento: number
  activo?: boolean
  insumos: { insumo_producto_id: number; cantidad: number }[]
}

export interface RecetaFiltros {
  q?: string
  producto_id?: number
  estado?: "activos" | "inactivos" | "todos"
  page?: number
  per_page?: number
}

export interface ConsumoProduccion {
  id: number
  insumo_producto_id: number
  insumo: string | null
  unidad: UnidadMedida | null
  contenido_cantidad: number | null
  contenido_unidad: UnidadContenido | null
  cantidad_teorica: number
  cantidad_real: number
}

export interface DetalleProduccion {
  id: number
  producto_id: number
  producto: string | null
  sku: string | null
  unidad: UnidadMedida | null
  receta_id: number | null
  receta: string | null
  cantidad_producida: number
  /** Calculado al completar con el costo de los insumos usados; null si no usó insumos. */
  costo_unitario: number | null
  consumos: ConsumoProduccion[]
}

export interface Produccion {
  id: number
  sucursal?: { id: number; nombre: string }
  turno: Turno
  /** "YYYY-MM-DD" */
  fecha_produccion: string
  estado: EstadoProduccion
  registrada_por?: string | null
  completada_en: string | null
  completada_por?: string | null
  anulada_en: string | null
  anulada_por?: string | null
  motivo_anulacion: string | null
  observaciones: string | null
  detalles?: DetalleProduccion[]
  creada_en: string | null
}

export interface ProduccionFiltros {
  sucursal_id?: number
  estado?: EstadoProduccion
  turno?: Turno
  desde?: string
  hasta?: string
  q?: string
  page?: number
  per_page?: number
}

export interface ProduccionPayload {
  sucursal_id?: number
  fecha_produccion: string
  turno: Turno
  observaciones: string | null
  items: {
    producto_id: number
    receta_id: number | null
    cantidad_producida: number
    consumos: { insumo_producto_id: number; cantidad_real: number }[]
  }[]
}
