import type {
  AfectacionIgv,
  EstadoFiltro,
  MotivoMovimiento,
  TipoAjuste,
  TipoProducto,
  UnidadContenido,
  UnidadMedida,
} from "@/features/productos/types"

/** Opción de un <Select>: valor enviado a la API y texto visible. */
export interface Option<T extends string = string> {
  value: T
  label: string
}

export const TIPO_PRODUCTO_LABEL: Record<TipoProducto, string> = {
  producto_terminado: "Para venta",
  insumo: "Insumo",
  ambos: "Venta e insumo",
}

export const UNIDAD_LABEL: Record<UnidadMedida, string> = {
  und: "Unidad",
  kg: "Kilogramo",
  g: "Gramo",
  lt: "Litro",
  ml: "Mililitro",
  saco: "Saco",
  caja: "Caja",
  paquete: "Paquete",
  docena: "Docena",
}

export const AFECTACION_IGV_LABEL: Record<AfectacionIgv, string> = {
  gravado: "Gravado (18%)",
  exonerado: "Exonerado",
  inafecto: "Inafecto",
}

export const ESTADO_FILTRO_LABEL: Record<EstadoFiltro, string> = {
  activos: "Activos",
  inactivos: "Inactivos",
  todos: "Todos",
}

export const MOTIVO_LABEL: Record<MotivoMovimiento, string> = {
  inventario_inicial: "Inventario inicial",
  compra: "Compra",
  anulacion_compra: "Anulación de compra",
  anulacion_produccion: "Anulación de producción",
  venta: "Venta",
  anulacion_venta: "Anulación de venta",
  produccion_consumo: "Consumo en producción",
  produccion_ingreso: "Ingreso por producción",
  traslado_salida: "Traslado (salida)",
  traslado_ingreso: "Traslado (ingreso)",
  merma: "Merma",
  ajuste_manual: "Ajuste manual",
}

/** Motivos permitidos en un ajuste manual (igual que AjusteStockRequest::MOTIVOS). */
export const MOTIVOS_AJUSTE: Record<TipoAjuste, readonly MotivoMovimiento[]> = {
  entrada: ["inventario_inicial", "ajuste_manual"],
  salida: ["merma", "ajuste_manual"],
}

export function toOptions<T extends string>(labels: Record<T, string>): Option<T>[] {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }))
}

export const TIPO_PRODUCTO_OPTIONS = toOptions(TIPO_PRODUCTO_LABEL)
export const UNIDAD_OPTIONS = toOptions(UNIDAD_LABEL)

/** Unidades para el contenido por unidad (ej. 1 saco = 50 kg). Abreviadas: se muestran junto a cantidades. */
export const UNIDAD_CONTENIDO_LABEL: Record<UnidadContenido, string> = {
  kg: "kg",
  g: "g",
  lt: "lt",
  ml: "ml",
  und: "und",
}
export const UNIDAD_CONTENIDO_OPTIONS = toOptions(UNIDAD_CONTENIDO_LABEL)

/** Unidades que ya son de medida: no necesitan contenido. */
export const UNIDADES_DE_MEDIDA: readonly UnidadMedida[] = ["kg", "g", "lt", "ml"]
export const AFECTACION_IGV_OPTIONS = toOptions(AFECTACION_IGV_LABEL)
export const ESTADO_FILTRO_OPTIONS = toOptions(ESTADO_FILTRO_LABEL)
