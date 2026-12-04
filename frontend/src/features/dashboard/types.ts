/** Respuesta de GET /api/dashboard. Cada bloque llega solo si el rol lo puede ver. */
import type { MetodoPago, Turno } from "@/features/caja/types"
import type { UnidadContenido, UnidadMedida } from "@/features/productos/types"

export interface DiaVentas {
  total: number
  tickets: number
}

export interface ResumenVentas {
  hoy: DiaVentas & { ticket_promedio: number }
  ayer: DiaVentas
  ultimos_dias: (DiaVentas & { fecha: string })[]
  por_metodo: { metodo_pago: MetodoPago; total: number }[]
  mas_vendidos: { producto_id: number; descripcion: string; unidad: UnidadMedida; cantidad: number; total: number }[]
  gastos_hoy: number
  /** Solo el gerente general. */
  ganancia?: { costo: number; ganancia: number; margen: number | null }
}

export interface EstadoCaja {
  sucursal_id: number
  sucursal: string
  abierta: boolean
  sesion: {
    id: number
    turno: Turno
    abierta_en: string | null
    cajero: string
    efectivo: number
    ingresos: number
  } | null
}

export type ConteoMonto = { cantidad: number; total: number }

export interface ProductoStockBajo {
  id: number
  nombre: string
  unidad: UnidadMedida
  /** Sucursal donde llegó al mínimo (con "todas" puede repetirse el producto). */
  sucursal_id: number
  sucursal: string
  stock: number
  stock_minimo: number
  contenido_cantidad: number | null
  contenido_unidad: UnidadContenido | null
}

export interface Dashboard {
  fecha: string
  sucursal_id: number | null
  ventas?: ResumenVentas
  por_cobrar?: ConteoMonto
  cajas?: EstadoCaja[]
  mis_pedidos?: Record<"pendiente_cobro" | "pagada" | "anulada", ConteoMonto>
  produccion?: {
    hoy: Record<"borrador" | "completada" | "anulada", number>
    pendientes: { id: number; fecha_produccion: string; turno: Turno; sucursal: string | null; productos: string[] }[]
  }
  stock_bajo?: { total: number; productos: ProductoStockBajo[] }
}
