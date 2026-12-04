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
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import type { Role } from "@/features/auth/permissions"
import { useSucursales } from "@/features/productos/hooks/use-productos"
import { PasswordInput } from "@/features/trabajadores/components/password-input"
import { ROL_DESCRIPCION, ROL_OPTIONS, esGerente } from "@/features/trabajadores/constants"
import { useGuardarTrabajador } from "@/features/trabajadores/hooks/use-trabajadores"
import type { Trabajador, TrabajadorPayload } from "@/features/trabajadores/types"
import { TIPO_DOCUMENTO_OPTIONS } from "@/features/ventas/constants"
import type { TipoDocumento } from "@/features/ventas/types"
import { applyApiValidationErrors } from "@/lib/form-errors"
import { getApiErrorMessage } from "@/lib/http"

const SIN_DOCUMENTO = "ninguno"

function crearSchema(esNuevo: boolean) {
  return z
    .object({
      name: z.string().trim().min(1, "El nombre es obligatorio.").max(100),
      apellido: z.string().trim().max(100),
      username: z
        .string()
        .trim()
        .min(3, "Mínimo 3 caracteres.")
        .max(50)
        .regex(/^[A-Za-z0-9._-]+$/, "Solo letras, números, punto, guion y guion bajo (sin espacios)."),
      email: z.union([z.literal(""), z.email("Correo no válido.")]),
      telefono: z.string().trim().max(20),
      direccion: z.string().trim().max(255),
      tipo_documento: z.string(),
      numero_documento: z.string().trim().max(20),
      rol: z.string().min(1, "Elige el rol."),
      sucursal_id: z.string(),
      password: z.string(),
    })
    .superRefine((v, ctx) => {
      if (!esGerente(v.rol) && !v.sucursal_id) {
        ctx.addIssue({ code: "custom", path: ["sucursal_id"], message: "Elige la sucursal donde trabaja." })
      }
      if (esNuevo && v.password.length < 6) {
        ctx.addIssue({ code: "custom", path: ["password"], message: "La contraseña debe tener al menos 6 caracteres." })
      }
    })
}

type TrabajadorFormValues = z.infer<ReturnType<typeof crearSchema>>

const CAMPOS: Path<TrabajadorFormValues>[] = [
  "name",
  "apellido",
  "username",
  "email",
  "telefono",
  "direccion",
  "tipo_documento",
  "numero_documento",
  "rol",
  "sucursal_id",
  "password",
]

const vacioANull = (v: string) => (v.trim() === "" ? null : v.trim())

function toPayload(v: TrabajadorFormValues, esNuevo: boolean): TrabajadorPayload {
  const sinDoc = v.tipo_documento === SIN_DOCUMENTO || !v.numero_documento.trim()
  return {
    name: v.name.trim(),
    apellido: vacioANull(v.apellido),
    username: v.username.trim().toUpperCase(),
    email: vacioANull(v.email),
    telefono: vacioANull(v.telefono),
    direccion: vacioANull(v.direccion),
    tipo_documento: sinDoc ? null : (v.tipo_documento as TipoDocumento),
    numero_documento: sinDoc ? null : v.numero_documento.trim(),
    rol: v.rol as Role,
    sucursal_id: esGerente(v.rol) || !v.sucursal_id ? null : Number(v.sucursal_id),
    ...(esNuevo ? { password: v.password } : {}),
  }
}

interface TrabajadorFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** null = nuevo trabajador. */
  trabajador: Trabajador | null
}

export function TrabajadorFormDialog({ open, onOpenChange, trabajador }: TrabajadorFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{trabajador ? `Editar a ${trabajador.nombre_completo}` : "Nuevo trabajador"}</DialogTitle>
          <DialogDescription>
            {trabajador
              ? "Si cambias su rol o sucursal, tendrá que volver a ingresar."
              : "Ingresará con el usuario y la contraseña que pongas aquí; comunícaselos en persona."}
          </DialogDescription>
        </DialogHeader>
        {/* Se monta al abrir: siempre empieza con los datos correctos. */}
        {open && (
          <TrabajadorForm
            key={trabajador?.id ?? "nuevo"}
            trabajador={trabajador}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function TrabajadorForm({ trabajador, onDone }: { trabajador: Trabajador | null; onDone: () => void }) {
  const esNuevo = trabajador === null
  const guardar = useGuardarTrabajador()
  const sucursales = useSucursales()
  const form = useForm<TrabajadorFormValues>({
    resolver: zodResolver(crearSchema(esNuevo)),
    defaultValues: {
      name: trabajador?.name ?? "",
      apellido: trabajador?.apellido ?? "",
      username: trabajador?.username ?? "",
      email: trabajador?.email ?? "",
      telefono: trabajador?.telefono ?? "",
      direccion: trabajador?.direccion ?? "",
      tipo_documento: trabajador ? (trabajador.tipo_documento ?? SIN_DOCUMENTO) : "dni",
      numero_documento: trabajador?.numero_documento ?? "",
      rol: trabajador?.rol ?? "",
      sucursal_id: trabajador?.sucursal_id ? String(trabajador.sucursal_id) : "",
      password: "",
    },
  })
  const { errors } = form.formState
  const [tipoDocumento, rol, sucursalId] = useWatch({
    control: form.control,
    name: ["tipo_documento", "rol", "sucursal_id"],
  })
  // Tu propio rol y sucursal no se cambian aquí (perderías el acceso).
  const bloqueado = trabajador?.es_yo ?? false

  const sucursalOptions = (sucursales.data ?? [])
    .filter((s) => s.activo || String(s.id) === sucursalId)
    .map((s) => ({ value: String(s.id), label: s.nombre }))

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const guardado = await guardar.mutateAsync({ id: trabajador?.id, payload: toPayload(values, esNuevo) })
      toast.success(
        esNuevo
          ? `${guardado.nombre_completo} ya puede ingresar como ${guardado.username}.`
          : `Datos de ${guardado.nombre_completo} actualizados.`,
      )
      onDone()
    } catch (err) {
      if (!applyApiValidationErrors(err, form.setError, CAMPOS)) {
        toast.error(getApiErrorMessage(err, "No se pudo guardar el trabajador."))
      }
    }
  })

  const campo = (name: Path<TrabajadorFormValues>, label: string, props: ComponentProps<typeof Input> = {}) => (
    <Field data-invalid={!!errors[name] || undefined}>
      <FieldLabel htmlFor={`trabajador-${name}`}>{label}</FieldLabel>
      <Input id={`trabajador-${name}`} aria-invalid={!!errors[name] || undefined} {...props} {...form.register(name)} />
      <FieldError errors={[errors[name]]} />
    </Field>
  )

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        {campo("name", "Nombres", { autoFocus: true })}
        {campo("apellido", "Apellidos")}

        <Field data-invalid={!!errors.rol || undefined}>
          <FieldLabel htmlFor="trabajador-rol">Rol</FieldLabel>
          <OptionsSelect
            id="trabajador-rol"
            value={rol}
            placeholder="Elige el rol"
            invalid={!!errors.rol}
            disabled={bloqueado}
            onValueChange={(v) => form.setValue("rol", v, { shouldDirty: true, shouldValidate: !!errors.rol })}
            options={ROL_OPTIONS}
          />
          {rol && <FieldDescription>{ROL_DESCRIPCION[rol as Role]}</FieldDescription>}
          <FieldError errors={[errors.rol]} />
        </Field>
        <Field data-invalid={!!errors.sucursal_id || undefined}>
          <FieldLabel htmlFor="trabajador-sucursal_id">Sucursal</FieldLabel>
          {esGerente(rol) ? (
            <Input id="trabajador-sucursal_id" value="Todas las sucursales" disabled />
          ) : (
            <OptionsSelect
              id="trabajador-sucursal_id"
              value={sucursalId}
              placeholder="Elige la sucursal"
              invalid={!!errors.sucursal_id}
              disabled={bloqueado}
              onValueChange={(v) =>
                form.setValue("sucursal_id", v, { shouldDirty: true, shouldValidate: !!errors.sucursal_id })
              }
              options={sucursalOptions}
            />
          )}
          <FieldError errors={[errors.sucursal_id]} />
        </Field>
        {bloqueado && (
          <p className="text-xs text-muted-foreground sm:col-span-2">
            Tu propio rol y sucursal solo los puede cambiar otro gerente.
          </p>
        )}

        {campo("username", "Usuario para ingresar", {
          className: "uppercase",
          autoComplete: "off",
          spellCheck: false,
        })}
        {esNuevo ? (
          <Field data-invalid={!!errors.password || undefined}>
            <FieldLabel htmlFor="trabajador-password">Contraseña</FieldLabel>
            <PasswordInput
              id="trabajador-password"
              aria-invalid={!!errors.password || undefined}
              {...form.register("password")}
              onGenerar={(p) => form.setValue("password", p, { shouldDirty: true, shouldValidate: true })}
            />
            <FieldError errors={[errors.password]} />
          </Field>
        ) : (
          <Field>
            <FieldLabel>Contraseña</FieldLabel>
            <FieldDescription>Se cambia con “Restablecer contraseña” en la lista.</FieldDescription>
          </Field>
        )}

        <Field>
          <FieldLabel htmlFor="trabajador-tipo_documento">Documento</FieldLabel>
          <OptionsSelect
            id="trabajador-tipo_documento"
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
        {campo("telefono", "Teléfono", { inputMode: "tel" })}
        {campo("email", "Correo (opcional)", { type: "email", autoComplete: "off" })}
        <div className="sm:col-span-2">{campo("direccion", "Dirección")}</div>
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
