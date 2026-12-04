/** Tipos del módulo Productos. Reflejan app/Http/Resources/*Resource.php del backend. */

export type TipoProducto = "producto_terminado" | "insumo" | "ambos"
export type UnidadMedida = "und" | "kg" | "g" | "lt" | "ml" | "saco" | "caja" | "paquete" | "docena"

/** Unidad en que se expresa el contenido de un saco, caja, paquete… */
export type UnidadContenido = "kg" | "g" | "lt" | "ml" | "und"
export type AfectacionIgv = "gravado" | "exonerado" | "inafecto"
export type TipoAjuste = "entrada" | "salida"
export type TipoMovimiento = TipoAjuste | "ajuste"
export type MotivoMovimiento =
  | "inventario_inicial"
  | "compra"
  | "anulacion_compra"
  | "anulacion_produccion"
  | "venta"
  | "anulacion_venta"
  | "produccion_consumo"
  | "produccion_ingreso"
  | "traslado_salida"
  | "traslado_ingreso"
  | "merma"
  | "ajuste_manual"

export type EstadoFiltro = "activos" | "inactivos" | "todos"

export interface Categoria {
  id: number
  nombre: string
  descripcion: string | null
  activo: boolean
  productos_count?: number
}

export interface Sucursal {
  id: number
  codigo: string
  nombre: string
  direccion: string | null
  telefono: string | null
  activo: boolean
}

export interface StockPorSucursal {
  sucursal_id: number
  sucursal: string | null
  cantidad: number
}

export interface Producto {
  id: number
  sku: string
  codigo_barras: string | null
  nombre: string
  descripcion: string | null
  categoria_id: number
  categoria?: { id: number; nombre: string } | null
  tipo: TipoProducto
  unidad: UnidadMedida
  /** 1 unidad = contenido_cantidad contenido_unidad (ej. 1 saco = 50 kg). */
  contenido_cantidad: number | null
  contenido_unidad: UnidadContenido | null
  afectacion_igv: AfectacionIgv
  precio_venta: number
  precio_costo: number
  stock_minimo: number
  /** Stock de la sucursal consultada, o la suma de todas. `null` si no se pidió. */
  stock: number | null
  /** Comprometido en pedidos por cobrar (solo con stock de una sucursal). */
  stock_reservado?: number
  /** stock - stock_reservado: lo que aún se puede pedir. */
  stock_disponible?: number
  /** El mínimo aplica por sucursal: en la vista de todas, basta con que una esté por debajo. */
  bajo_stock: boolean
  /** Solo en la vista de todas las sucursales: nombres de las sucursales que llegaron al mínimo (stock <= mínimo). */
  sucursales_bajo_stock?: string[]
  activo: boolean
  stocks?: StockPorSucursal[]
  created_at: string | null
  updated_at: string | null
}

export interface MovimientoInventario {
  id: number
  fecha: string | null
  sucursal?: { id: number; nombre: string }
  tipo: TipoMovimiento
  motivo: MotivoMovimiento
  cantidad: number
  saldo_posterior: number
  costo_unitario: number | null
  usuario?: { id: number; nombre: string }
  referencia_tipo: string | null
  referencia_id: number | null
  observaciones: string | null
}

export interface ProductoFiltros {
  q?: string
  categoria_id?: number
  tipo?: TipoProducto
  estado?: EstadoFiltro
  bajo_stock?: boolean
  /** Solo productos que se venden (excluye insumos). */
  vendible?: boolean
  /** Productos puntuales. */
  ids?: number[]
  sucursal_id?: number
  page?: number
  per_page?: number
}

export interface ProductoPayload {
  sku: string
  codigo_barras: string | null
  nombre: string
  descripcion: string | null
  categoria_id: number
  tipo: TipoProducto
  unidad: UnidadMedida
  contenido_cantidad: number | null
  contenido_unidad: UnidadContenido | null
  afectacion_igv: AfectacionIgv
  precio_venta: number
  precio_costo: number
  stock_minimo: number
}

export interface AjusteStockPayload {
  sucursal_id?: number
  tipo: TipoAjuste
  motivo: MotivoMovimiento
  cantidad: number
  costo_unitario?: number | null
  observaciones?: string | null
}

export interface CategoriaPayload {
  nombre: string
  descripcion?: string | null
  activo?: boolean
}
