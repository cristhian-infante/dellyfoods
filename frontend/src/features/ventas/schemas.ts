import { z } from "zod"

import { BOLETA_MONTO_IDENTIFICACION, redondear } from "@/features/ventas/constants"
import type { CobroPayload } from "@/features/ventas/types"
import { decimal } from "@/lib/schemas"

const RUC = /^(10|15|17|20)\d{9}$/
const DNI = /^\d{8}$/

const pagoSchema = z.object({
  metodo_pago: z.enum(["efectivo", "yape_plin", "tarjeta", "transferencia"]),
  monto: decimal({ positive: true }),
  monto_recibido: decimal({ required: false }),
  codigo_operacion: z.string().trim().max(50, "Máximo 50 caracteres."),
})

/**
 * Cobro de un pedido. Replica las reglas de CobrarVentaRequest + VentaService
 * (factura con RUC y dirección, boleta > S/ 700 con documento, pagos = total);
 * el backend sigue siendo la validación definitiva.
 */
export function crearCobroSchema(total: number) {
  return z
    .object({
      tipo_comprobante: z.enum(["ticket", "boleta", "factura"]),
      doc_tipo: z.enum(["dni", "ruc", "ce", "pasaporte"]),
      doc_numero: z.string().trim().max(20, "Máximo 20 caracteres."),
      nombre: z.string().trim().max(255, "Máximo 255 caracteres."),
      direccion: z.string().trim().max(255, "Máximo 255 caracteres."),
      pagos: z.array(pagoSchema).min(1, "Agrega un pago.").max(4, "Máximo 4 pagos."),
    })
    .superRefine((v, ctx) => {
      const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message })
      const conCliente = v.tipo_comprobante !== "ticket"

      if (v.tipo_comprobante === "factura") {
        if (!RUC.test(v.doc_numero)) {
          issue(["doc_numero"], "Ingresa un RUC válido (11 dígitos, empieza con 10, 15, 17 o 20).")
        }
        if (!v.nombre) issue(["nombre"], "Ingresa la razón social.")
        if (!v.direccion) issue(["direccion"], "La factura requiere la dirección del cliente.")
      } else if (conCliente) {
        if (!v.doc_numero && total > BOLETA_MONTO_IDENTIFICACION) {
          issue(["doc_numero"], `Las boletas mayores a S/ ${BOLETA_MONTO_IDENTIFICACION} requieren el documento del cliente.`)
        }
        if (v.doc_numero) {
          if (v.doc_tipo === "dni" && !DNI.test(v.doc_numero)) issue(["doc_numero"], "El DNI debe tener 8 dígitos.")
          if (v.doc_tipo === "ruc" && !RUC.test(v.doc_numero)) issue(["doc_numero"], "RUC no válido.")
          if (!v.nombre) issue(["nombre"], "Ingresa el nombre del cliente.")
        }
      }

      let pagado = 0
      v.pagos.forEach((p, i) => {
        const monto = Number(p.monto) || 0
        pagado += monto
        if (p.metodo_pago === "efectivo" && p.monto_recibido !== "" && Number(p.monto_recibido) < monto) {
          issue(["pagos", i, "monto_recibido"], "Lo recibido no cubre el monto.")
        }
      })
      if (redondear(pagado) !== redondear(total)) {
        issue(["pagos"], "La suma de los pagos debe ser igual al total.")
      }
    })
}

export type CobroFormValues = z.infer<ReturnType<typeof crearCobroSchema>>

export function cobroFormToPayload(v: CobroFormValues): CobroPayload {
  const conCliente = v.tipo_comprobante !== "ticket" && v.doc_numero !== ""
  const doc_tipo = v.tipo_comprobante === "factura" ? "ruc" : v.doc_tipo

  return {
    tipo_comprobante: v.tipo_comprobante,
    ...(conCliente && {
      cliente_doc_tipo: doc_tipo,
      cliente_doc_numero: v.doc_numero,
      cliente_nombre: v.nombre,
      cliente_direccion: v.direccion || undefined,
    }),
    pagos: v.pagos.map((p) => {
      const monto = Number(p.monto)
      return p.metodo_pago === "efectivo"
        ? { metodo_pago: p.metodo_pago, monto, monto_recibido: p.monto_recibido === "" ? monto : Number(p.monto_recibido) }
        : { metodo_pago: p.metodo_pago, monto, codigo_operacion: p.codigo_operacion || undefined }
    }),
  }
}
