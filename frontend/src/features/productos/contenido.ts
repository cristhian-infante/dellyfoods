/**
 * Contenido por unidad (ej. 1 saco = 50 kg). El stock y la API trabajan en la unidad del
 * producto (sacos); en recetas y producción se muestra y se escribe en el contenido (kg).
 */
import { UNIDAD_CONTENIDO_LABEL, UNIDAD_LABEL } from "@/features/productos/constants"
import type { UnidadContenido, UnidadMedida } from "@/features/productos/types"
import { formatQuantity } from "@/lib/format"

export interface ConContenido {
  unidad: UnidadMedida | null
  contenido_cantidad?: number | null
  contenido_unidad?: UnidadContenido | null
}

const PLURAL: Partial<Record<UnidadMedida, string>> = {
  und: "unidades",
  saco: "sacos",
  caja: "cajas",
  paquete: "paquetes",
  docena: "docenas",
}

export function tieneContenido(p: ConContenido): p is ConContenido & {
  contenido_cantidad: number
  contenido_unidad: UnidadContenido
} {
  return p.contenido_cantidad != null && p.contenido_cantidad > 0 && p.contenido_unidad != null
}

/** Cantidad en la unidad del producto → en su contenido (0.1 saco → 5 kg). */
export function aContenido(cantidad: number, p: ConContenido): number {
  return tieneContenido(p) ? Math.round(cantidad * p.contenido_cantidad * 1000) / 1000 : cantidad
}

/** Cantidad en el contenido → en la unidad del producto (5 kg → 0.1 saco), con 4 decimales. */
export function deContenido(valor: number, p: ConContenido): number {
  return tieneContenido(p) ? Math.round((valor / p.contenido_cantidad) * 10000) / 10000 : valor
}

/** Unidad en que se escribe la cantidad: "kg" si tiene contenido, si no la del producto. */
export function unidadDeTrabajo(p: ConContenido): string {
  if (tieneContenido(p)) return UNIDAD_CONTENIDO_LABEL[p.contenido_unidad]
  return p.unidad ? UNIDAD_LABEL[p.unidad] : ""
}

function nombreUnidad(unidad: UnidadMedida | null, cantidad: number): string {
  if (!unidad) return ""
  return cantidad === 1 ? UNIDAD_LABEL[unidad].toLowerCase() : (PLURAL[unidad] ?? UNIDAD_LABEL[unidad].toLowerCase())
}

/** "1 saco = 50 kg" */
export function describirContenido(p: ConContenido): string | null {
  if (!tieneContenido(p) || !p.unidad) return null
  return `1 ${nombreUnidad(p.unidad, 1)} = ${formatQuantity(p.contenido_cantidad)} ${UNIDAD_CONTENIDO_LABEL[p.contenido_unidad]}`
}

/**
 * Cantidad legible para el taller.
 * - "consumo": 0.1 saco → "5 kg".
 * - "stock": 3.9 sacos → "3 sacos + 45 kg" (sacos cerrados + lo que queda en el abierto).
 */
export function formatConContenido(cantidad: number, p: ConContenido, modo: "consumo" | "stock" = "consumo"): string {
  if (!tieneContenido(p)) return `${formatQuantity(cantidad)} ${nombreUnidad(p.unidad, cantidad)}`.trim()
  const uc = UNIDAD_CONTENIDO_LABEL[p.contenido_unidad]

  if (modo === "consumo" || cantidad <= 0) return `${formatQuantity(aContenido(cantidad, p))} ${uc}`

  const enteros = Math.floor(cantidad + 1e-9)
  const resto = Math.round((cantidad - enteros) * p.contenido_cantidad * 100) / 100
  const partes: string[] = []
  if (enteros > 0) partes.push(`${enteros} ${nombreUnidad(p.unidad, enteros)}`)
  if (resto > 0) partes.push(`${formatQuantity(resto)} ${uc}`)
  return partes.join(" + ") || `0 ${uc}`
}
