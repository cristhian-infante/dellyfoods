import { zodResolver } from "@hookform/resolvers/zod"
import { PrinterIcon } from "lucide-react"
import type { ComponentProps } from "react"
import { useForm, type Path } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useGuardarEmpresa } from "@/features/configuracion/hooks/use-empresa"
import type { Empresa } from "@/features/configuracion/types"
import { imprimirComprobante } from "@/features/ventas/lib/imprimir-comprobante"
import type { Venta } from "@/features/ventas/types"
import { applyApiValidationErrors } from "@/lib/form-errors"
import { getApiErrorMessage } from "@/lib/http"

const texto = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres.`)

const empresaSchema = z.object({
  ruc: z
    .string()
    .trim()
    .regex(/^(10|15|17|20)\d{9}$/, "El RUC debe tener 11 dígitos y empezar con 10, 15, 17 o 20."),
  razon_social: texto(255).min(1, "La razón social es obligatoria."),
  nombre_comercial: texto(255),
  direccion_fiscal: texto(255),
  telefono: texto(30),
  correo: z.union([z.literal(""), z.email("Correo no válido.")]),
  mensaje_comprobante: texto(255),
})

type EmpresaFormValues = z.infer<typeof empresaSchema>

const CAMPOS: Path<EmpresaFormValues>[] = [
  "ruc",
  "razon_social",
  "nombre_comercial",
  "direccion_fiscal",
  "telefono",
  "correo",
  "mensaje_comprobante",
]

const vacioANull = (valor: string) => (valor.trim() === "" ? null : valor.trim())

function toPayload(values: EmpresaFormValues): Empresa {
  return {
    ruc: values.ruc.trim(),
    razon_social: values.razon_social.trim().toUpperCase(),
    nombre_comercial: vacioANull(values.nombre_comercial),
    direccion_fiscal: vacioANull(values.direccion_fiscal),
    telefono: vacioANull(values.telefono),
    correo: vacioANull(values.correo),
    mensaje_comprobante: vacioANull(values.mensaje_comprobante),
  }
}

function toFormValues(empresa: Empresa): EmpresaFormValues {
  return {
    ruc: empresa.ruc,
    razon_social: empresa.razon_social,
    nombre_comercial: empresa.nombre_comercial ?? "",
    direccion_fiscal: empresa.direccion_fiscal ?? "",
    telefono: empresa.telefono ?? "",
    correo: empresa.correo ?? "",
    mensaje_comprobante: empresa.mensaje_comprobante ?? "",
  }
}

/** Venta ficticia para probar la impresora sin cobrar nada. */
function ventaDePrueba(): Venta {
  const ahora = new Date().toISOString()
  return {
    id: 0,
    estado: "pagada",
    tipo_comprobante: "ticket",
    serie: null,
    numero: null,
    comprobante: "PRUEBA DE IMPRESIÓN",
    vendedor_id: 0,
    vendedor: "Vendedor de prueba",
    cajero: "Cajero de prueba",
    cliente: { id: null, doc_tipo: null, doc_numero: null, nombre: null, direccion: null },
    op_gravada: 21.19,
    op_exonerada: 0,
    op_inafecta: 0,
    igv: 3.81,
    descuento: 0,
    total: 25,
    detalles: [
      { id: 1, producto_id: 0, descripcion: "PRODUCTO DE PRUEBA", unidad: "und", cantidad: 2, precio_unitario: 5, afectacion_igv: "gravado", igv: 1.53, subtotal: 10 },
      { id: 2, producto_id: 0, descripcion: "PRODUCTO A GRANEL", unidad: "kg", cantidad: 0.5, precio_unitario: 30, afectacion_igv: "gravado", igv: 2.29, subtotal: 15 },
    ],
    pagos: [{ id: 1, metodo_pago: "efectivo", monto: 25, monto_recibido: 50, vuelto: 25, codigo_operacion: null }],
    observaciones: null,
    creada_en: ahora,
    emitida_en: ahora,
    anulada_en: null,
    motivo_anulacion: null,
  }
}

/** Datos del emisor que salen en la cabecera y el pie de cada comprobante. */
export function EmpresaForm({ empresa }: { empresa: Empresa }) {
  const guardar = useGuardarEmpresa()
  const form = useForm<EmpresaFormValues>({
    resolver: zodResolver(empresaSchema),
    defaultValues: toFormValues(empresa),
  })
  const { errors, isDirty } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const guardada = await guardar.mutateAsync(toPayload(values))
      form.reset(toFormValues(guardada))
      toast.success("Datos de la empresa guardados.")
    } catch (err) {
      if (!applyApiValidationErrors(err, form.setError, CAMPOS)) {
        toast.error(getApiErrorMessage(err, "No se pudieron guardar los datos."))
      }
    }
  })

  // Usa lo que está en pantalla (aunque aún no se guarde) para ver cómo queda.
  const imprimirPrueba = () => imprimirComprobante(ventaDePrueba(), toPayload(form.getValues()))

  const campo = (
    name: Path<EmpresaFormValues>,
    label: string,
    props: ComponentProps<typeof Input> = {},
    ayuda?: string
  ) => (
    <Field data-invalid={!!errors[name] || undefined}>
      <FieldLabel htmlFor={`empresa-${name}`}>{label}</FieldLabel>
      <Input id={`empresa-${name}`} aria-invalid={!!errors[name] || undefined} {...props} {...form.register(name)} />
      {ayuda && <FieldDescription>{ayuda}</FieldDescription>}
      <FieldError errors={[errors[name]]} />
    </Field>
  )

  return (
    <Card className="max-w-3xl">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <CardHeader>
          <CardTitle>Datos de la empresa</CardTitle>
          <CardDescription>
            Aparecen en la cabecera de los tickets, boletas y facturas. La dirección y el teléfono de cada
            sucursal tienen prioridad sobre los de aquí.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            {campo("ruc", "RUC", { inputMode: "numeric", maxLength: 11, autoComplete: "off" })}
            {campo("razon_social", "Razón social", { className: "uppercase" })}
            {campo("nombre_comercial", "Nombre comercial", {}, "Va en grande. Si está vacío se usa la razón social.")}
            {campo("direccion_fiscal", "Dirección fiscal")}
            {campo("telefono", "Teléfono", { inputMode: "tel" })}
            {campo("correo", "Correo", { type: "email", autoComplete: "off" })}
            <div className="sm:col-span-2">
              {campo("mensaje_comprobante", "Mensaje al pie del comprobante", { placeholder: "¡Gracias por su compra!" })}
            </div>
          </FieldGroup>
        </CardContent>
        <CardFooter className="flex flex-wrap justify-between gap-2 border-t">
          <Button type="button" variant="outline" onClick={imprimirPrueba}>
            <PrinterIcon />
            Imprimir ticket de prueba
          </Button>
          <Button type="submit" disabled={!isDirty || guardar.isPending}>
            {guardar.isPending ? "Guardando…" : "Guardar cambios"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
