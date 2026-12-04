import { useState } from "react"

/**
 * Devuelve `value`, o el último valor no nulo que tuvo.
 * Sirve para diálogos/paneles controlados por "elemento seleccionado": al cerrar
 * (valor → null) el contenido se mantiene durante la animación de salida en vez de vaciarse.
 */
export function useUltimoNoNulo<T>(value: T | null): T | null {
  const [ultimo, setUltimo] = useState(value)
  if (value !== null && value !== ultimo) setUltimo(value)
  return value ?? ultimo
}
