import { z } from "zod"

/**
 * Número decimal escrito en un <input> (los formularios trabajan con strings
 * y convierten a número al enviar).
 */
export const decimal = ({ required = true, positive = false } = {}) =>
  z
    .string()
    .trim()
    .refine((v) => !required || v !== "", "Este campo es obligatorio.")
    .refine((v) => v === "" || Number.isFinite(Number(v)), "Ingresa un número válido.")
    .refine(
      (v) => v === "" || (positive ? Number(v) > 0 : Number(v) >= 0),
      positive ? "Debe ser mayor que 0." : "No puede ser negativo."
    )

/** Convierte un campo opcional de texto en número o `undefined`. */
export function toNumberOrUndefined(value: string): number | undefined {
  return value.trim() === "" ? undefined : Number(value)
}
