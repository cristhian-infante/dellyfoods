import { z } from "zod"

import type { AjusteStockPayload, Producto, ProductoPayload } from "@/features/productos/types"
import { UNIDADES_DE_MEDIDA } from "@/features/productos/constants"
import { decimal } from "@/lib/schemas"

/**
 * Los formularios trabajan con strings (lo que dan los <input>) y se convierten
 * a números al enviar. Las reglas replican ProductoRequest / AjusteStockRequest:
 * el backend sigue siendo la validación definitiva.
 */
export const productoSchema = z.object({
  sku: z.string().trim().min(1, "El SKU es obligatorio.").max(50, "Máximo 50 caracteres."),
  codigo_barras: z.string().trim().max(50, "Máximo 50 caracteres."),
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(255, "Máximo 255 caracteres."),
  descripcion: z.string().trim().max(1000, "Máximo 1000 caracteres."),
  categoria_id: z.string().min(1, "Selecciona una categoría."),
  tipo: z.enum(["producto_terminado", "insumo", "ambos"]),
  unidad: z.enum(["und", "kg", "g", "lt", "ml", "saco", "caja", "paquete", "docena"]),
  afectacion_igv: z.enum(["gravado", "exonerado", "inafecto"]),
  // Un insumo no se vende: el precio de venta solo es obligatorio para lo que sí se vende.
  precio_venta: decimal({ required: false }),
  precio_costo: decimal(),
  stock_minimo: decimal(),
  // Contenido de cada unidad (ej. 1 saco = 50 kg): ambos o ninguno.
  contenido_cantidad: decimal({ required: false }),
  contenido_unidad: z.enum(["", "kg", "g", "lt", "ml", "und"]),
}).superRefine((values, ctx) => {
  const pideContenido = !UNIDADES_DE_MEDIDA.includes(values.unidad)
  if (pideContenido && values.contenido_cantidad !== "" && Number(values.contenido_cantidad) <= 0) {
    ctx.addIssue({ code: "custom", path: ["contenido_cantidad"], message: "Debe ser mayor que 0." })
  }
  if (pideContenido && values.contenido_cantidad !== "" && values.contenido_unidad === "") {
    ctx.addIssue({ code: "custom", path: ["contenido_unidad"], message: "Elige la unidad del contenido." })
  }
  if (pideContenido && values.contenido_cantidad === "" && values.contenido_unidad !== "") {
    ctx.addIssue({ code: "custom", path: ["contenido_cantidad"], message: "Indica cuánto contiene (ej. 50)." })
  }
  if (pideContenido && values.contenido_unidad !== "" && values.contenido_unidad === values.unidad) {
    ctx.addIssue({ code: "custom", path: ["contenido_unidad"], message: "Debe ser distinta a la unidad del producto." })
  }
  if (values.tipo !== "insumo" && values.precio_venta === "") {
    ctx.addIssue({ code: "custom", path: ["precio_venta"], message: "Este campo es obligatorio." })
  }
})

export type ProductoFormValues = z.infer<typeof productoSchema>

export function productoToFormValues(producto?: Producto | null): ProductoFormValues {
  return {
    sku: producto?.sku ?? "",
    codigo_barras: producto?.codigo_barras ?? "",
    nombre: producto?.nombre ?? "",
    descripcion: producto?.descripcion ?? "",
    categoria_id: producto ? String(producto.categoria_id) : "",
    tipo: producto?.tipo ?? "producto_terminado",
    unidad: producto?.unidad ?? "und",
    afectacion_igv: producto?.afectacion_igv ?? "gravado",
    precio_venta: producto ? String(producto.precio_venta) : "",
    precio_costo: producto ? String(producto.precio_costo) : "0",
    stock_minimo: producto ? String(producto.stock_minimo) : "0",
    contenido_cantidad: producto?.contenido_cantidad != null ? String(producto.contenido_cantidad) : "",
    contenido_unidad: producto?.contenido_unidad ?? "",
  }
}

export function productoFormToPayload(values: ProductoFormValues): ProductoPayload {
  return {
    sku: values.sku.toUpperCase(),
    codigo_barras: values.codigo_barras || null,
    nombre: values.nombre,
    descripcion: values.descripcion || null,
    categoria_id: Number(values.categoria_id),
    tipo: values.tipo,
    unidad: values.unidad,
    afectacion_igv: values.afectacion_igv,
    precio_venta: values.tipo === "insumo" ? 0 : Number(values.precio_venta),
    precio_costo: Number(values.precio_costo),
    stock_minimo: Number(values.stock_minimo),
    ...(UNIDADES_DE_MEDIDA.includes(values.unidad) || values.contenido_cantidad === "" || values.contenido_unidad === ""
      ? { contenido_cantidad: null, contenido_unidad: null }
      : { contenido_cantidad: Number(values.contenido_cantidad), contenido_unidad: values.contenido_unidad }),
  }
}

export const ajusteStockSchema = z
  .object({
    sucursal_id: z.string(),
    /** Solo el gerente (sin sucursal asignada) elige la sucursal. */
    requiere_sucursal: z.boolean(),
    tipo: z.enum(["entrada", "salida"]),
    motivo: z.enum(["inventario_inicial", "merma", "ajuste_manual"]),
    cantidad: decimal({ positive: true }),
    costo_unitario: decimal({ required: false }),
    observaciones: z.string().trim().max(500, "Máximo 500 caracteres."),
  })
  .superRefine((values, ctx) => {
    if (values.requiere_sucursal && !values.sucursal_id) {
      ctx.addIssue({ code: "custom", path: ["sucursal_id"], message: "Selecciona la sucursal." })
    }
    if (values.motivo === "ajuste_manual" && !values.observaciones) {
      ctx.addIssue({
        code: "custom",
        path: ["observaciones"],
        message: "Indica la razón del ajuste manual.",
      })
    }
  })

export type AjusteStockFormValues = z.infer<typeof ajusteStockSchema>

export function ajusteFormToPayload(values: AjusteStockFormValues): AjusteStockPayload {
  return {
    sucursal_id: values.requiere_sucursal ? Number(values.sucursal_id) : undefined,
    tipo: values.tipo,
    motivo: values.motivo,
    cantidad: Number(values.cantidad),
    costo_unitario:
      values.tipo === "entrada" && values.costo_unitario !== "" ? Number(values.costo_unitario) : null,
    observaciones: values.observaciones || null,
  }
}

export const categoriaSchema = z.object({
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(100, "Máximo 100 caracteres."),
})

export type CategoriaFormValues = z.infer<typeof categoriaSchema>
