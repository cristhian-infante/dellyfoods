import type { ComponentProps } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch, type Path } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { OptionsSelect } from "@/components/shared/options-select"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useGuardarProveedor } from "@/features/proveedores/hooks/use-proveedores"
import type { Proveedor, ProveedorPayload } from "@/features/proveedores/types"
import { TIPO_DOCUMENTO_OPTIONS } from "@/features/ventas/constants"
import type { TipoDocumento } from "@/features/ventas/types"
import { applyApiValidationErrors } from "@/lib/form-errors"
import { getApiErrorMessage } from "@/lib/http"

const SIN_DOCUMENTO = "ninguno"

const proveedorSchema = z
  .object({
    nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(255),
    tipo_documento: z.string(),
    numero_documento: z.string().trim().max(20),
    contacto: z.string().trim().max(255),
    telefono: z.string().trim().max(20),
    correo: z.union([z.literal(""), z.email("Correo no válido.")]),
    direccion: z.string().trim().max(255),
  })
  .superRefine((v, ctx) => {
    const doc = v.numero_documento.trim()
    if (v.tipo_documento === "ruc" && doc && !/^(10|15|17|20)\d{9}$/.test(doc)) {
      ctx.addIssue({ code: "custom", path: ["numero_documento"], message: "El RUC tiene 11 dígitos y empieza con 10, 15, 17 o 20." })
    }
    if (v.tipo_documento === "dni" && doc && !/^\d{8}$/.test(doc)) {
      ctx.addIssue({ code: "custom", path: ["numero_documento"], message: "El DNI tiene 8 dígitos." })
    }
  })

type ProveedorFormValues = z.infer<typeof proveedorSchema>

const CAMPOS: Path<ProveedorFormValues>[] = [
  "nombre",
  "tipo_documento",
  "numero_documento",
  "contacto",
  "telefono",
  "correo",
  "direccion",
]

const vacioANull = (v: string) => (v.trim() === "" ? null : v.trim())

function toPayload(v: ProveedorFormValues): ProveedorPayload {
  const sinDoc = v.tipo_documento === SIN_DOCUMENTO || !v.numero_documento.trim()
  return {
    nombre: v.nombre.trim(),
    tipo_documento: sinDoc ? null : (v.tipo_documento as TipoDocumento),
    numero_documento: sinDoc ? null : v.numero_documento.trim(),
    contacto: vacioANull(v.contacto),
    telefono: vacioANull(v.telefono),
    correo: vacioANull(v.correo),
    direccion: vacioANull(v.direccion),
  }
}

interface ProveedorFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** null = nuevo proveedor. */
  proveedor: Proveedor | null
  onSaved?: (proveedor: Proveedor) => void
}

export function ProveedorFormDialog({ open, onOpenChange, proveedor, onSaved }: ProveedorFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{proveedor ? "Editar proveedor" : "Nuevo proveedor"}</DialogTitle>
          <DialogDescription>El RUC permite identificarlo en las facturas de compra.</DialogDescription>
        </DialogHeader>
        {/* Se monta al abrir: siempre empieza con los datos correctos. */}
        {open && (
          <ProveedorForm
            key={proveedor?.id ?? "nuevo"}
            proveedor={proveedor}
            onDone={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function ProveedorForm({
  proveedor,
  onDone,
  onSaved,
}: {
  proveedor: Proveedor | null
  onDone: () => void
  onSaved?: (proveedor: Proveedor) => void
}) {
  const guardar = useGuardarProveedor()
  const form = useForm<ProveedorFormValues>({
    resolver: zodResolver(proveedorSchema),
    defaultValues: {
      nombre: proveedor?.nombre ?? "",
      tipo_documento: proveedor ? (proveedor.tipo_documento ?? SIN_DOCUMENTO) : "ruc",
      numero_documento: proveedor?.numero_documento ?? "",
      contacto: proveedor?.contacto ?? "",
      telefono: proveedor?.telefono ?? "",
      correo: proveedor?.correo ?? "",
      direccion: proveedor?.direccion ?? "",
    },
  })
  const { errors } = form.formState
  const tipoDocumento = useWatch({ control: form.control, name: "tipo_documento" })

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const guardado = await guardar.mutateAsync({ id: proveedor?.id, payload: toPayload(values) })
      toast.success(proveedor ? "Proveedor actualizado." : `Proveedor ${guardado.nombre} creado.`)
      onSaved?.(guardado)
      onDone()
    } catch (err) {
      if (!applyApiValidationErrors(err, form.setError, CAMPOS)) {
        toast.error(getApiErrorMessage(err, "No se pudo guardar el proveedor."))
      }
    }
  })

  const campo = (name: Path<ProveedorFormValues>, label: string, props: ComponentProps<typeof Input> = {}) => (
    <Field data-invalid={!!errors[name] || undefined}>
      <FieldLabel htmlFor={`proveedor-${name}`}>{label}</FieldLabel>
      <Input id={`proveedor-${name}`} aria-invalid={!!errors[name] || undefined} {...props} {...form.register(name)} />
      <FieldError errors={[errors[name]]} />
    </Field>
  )

  return (
    // stopPropagation: puede abrirse dentro del formulario de compra (portal, pero React propaga el submit).
    <form
      onSubmit={(e) => {
        e.stopPropagation()
        void onSubmit(e)
      }}
      noValidate
      className="flex flex-col gap-4"
    >
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          {campo("nombre", "Nombre o razón social", { className: "uppercase", autoFocus: true })}
        </div>
        <Field>
          <FieldLabel htmlFor="proveedor-tipo_documento">Documento</FieldLabel>
          <OptionsSelect
            id="proveedor-tipo_documento"
            value={tipoDocumento}
            onValueChange={(v) => form.setValue("tipo_documento", v || SIN_DOCUMENTO, { shouldDirty: true })}
            options={[{ value: SIN_DOCUMENTO, label: "Sin documento" }, ...TIPO_DOCUMENTO_OPTIONS]}
          />
        </Field>
        {campo("numero_documento", "Número", {
          inputMode: "numeric",
          autoComplete: "off",
          disabled: tipoDocumento === SIN_DOCUMENTO,
        })}
        {campo("contacto", "Persona de contacto")}
        {campo("telefono", "Teléfono", { inputMode: "tel" })}
        {campo("correo", "Correo", { type: "email", autoComplete: "off" })}
        {campo("direccion", "Dirección")}
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={guardar.isPending}>
          {guardar.isPending ? "Guardando…" : "Guardar"}
        </Button>
      </DialogFooter>
    </form>
  )
}
