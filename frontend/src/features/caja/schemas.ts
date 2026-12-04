import { z } from "zod"

import { METODOS_PAGO } from "@/features/caja/constants"
import type { AbrirCajaPayload, CerrarCajaPayload, MetodoPago } from "@/features/caja/types"
import { decimal } from "@/lib/schemas"

export const abrirCajaSchema = z.object({
  turno: z.enum(["manana", "tarde"]),
  monto_inicial: decimal(),
  observaciones: z.string().trim().max(500, "Máximo 500 caracteres."),
})

export type AbrirCajaFormValues = z.infer<typeof abrirCajaSchema>

export function abrirFormToPayload(values: AbrirCajaFormValues, sucursalId?: number): AbrirCajaPayload {
  return {
    sucursal_id: sucursalId,
    turno: values.turno,
    monto_inicial: Number(values.monto_inicial),
    observaciones: values.observaciones || null,
  }
}

/** Monto contado por cada método de pago (CerrarCajaRequest exige los cuatro). */
export const cerrarCajaSchema = z.object({
  declarados: z.object({
    efectivo: decimal(),
    yape_plin: decimal(),
    tarjeta: decimal(),
    transferencia: decimal(),
  }),
  observaciones: z.string().trim().max(500, "Máximo 500 caracteres."),
})

export type CerrarCajaFormValues = z.infer<typeof cerrarCajaSchema>

export function cerrarFormToPayload(values: CerrarCajaFormValues): CerrarCajaPayload {
  const declarados = Object.fromEntries(
    METODOS_PAGO.map((m) => [m, Number(values.declarados[m])])
  ) as Record<MetodoPago, number>
  return { declarados, observaciones: values.observaciones || null }
}
