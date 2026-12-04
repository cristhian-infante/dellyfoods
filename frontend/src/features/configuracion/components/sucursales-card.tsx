import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, type Path } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useGuardarSucursal } from "@/features/configuracion/hooks/use-empresa"
import { useSucursales } from "@/features/productos/hooks/use-productos"
import type { Sucursal } from "@/features/productos/types"
import { applyApiValidationErrors } from "@/lib/form-errors"
import { getApiErrorMessage } from "@/lib/http"

const sucursalSchema = z.object({
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(100, "Máximo 100 caracteres."),
  direccion: z.string().trim().max(255, "Máximo 255 caracteres."),
  telefono: z.string().trim().max(30, "Máximo 30 caracteres."),
})

type SucursalFormValues = z.infer<typeof sucursalSchema>

const CAMPOS: Path<SucursalFormValues>[] = ["nombre", "direccion", "telefono"]

const toFormValues = (s: Sucursal): SucursalFormValues => ({
  nombre: s.nombre,
  direccion: s.direccion ?? "",
  telefono: s.telefono ?? "",
})

/** Nombre, dirección y teléfono de cada local: salen en los comprobantes que emite. */
export function SucursalesCard() {
  const sucursales = useSucursales()

  let contenido
  if (sucursales.data) contenido = sucursales.data.map((s) => <SucursalForm key={s.id} sucursal={s} />)
  else if (sucursales.isError) contenido = <p className="text-sm text-destructive">No se pudieron cargar las sucursales.</p>
  else contenido = <Skeleton className="h-40" />

  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle>Sucursales</CardTitle>
        <CardDescription>
          La dirección y el teléfono de cada sucursal se imprimen en sus comprobantes. Si se dejan vacíos, se
          usan los de la empresa.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col divide-y">{contenido}</CardContent>
    </Card>
  )
}

function SucursalForm({ sucursal }: { sucursal: Sucursal }) {
  const guardar = useGuardarSucursal()
  const form = useForm<SucursalFormValues>({
    resolver: zodResolver(sucursalSchema),
    defaultValues: toFormValues(sucursal),
  })
  const { errors, isDirty } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const guardada = await guardar.mutateAsync({
        id: sucursal.id,
        payload: {
          nombre: values.nombre.trim(),
          direccion: values.direccion.trim() || null,
          telefono: values.telefono.trim() || null,
        },
      })
      form.reset(toFormValues(guardada))
      toast.success(`Sucursal ${guardada.nombre} actualizada.`)
    } catch (err) {
      if (!applyApiValidationErrors(err, form.setError, CAMPOS)) {
        toast.error(getApiErrorMessage(err, "No se pudo guardar la sucursal."))
      }
    }
  })

  const id = (campo: string) => `sucursal-${sucursal.id}-${campo}`

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex items-center gap-2">
        <Badge variant="outline">{sucursal.codigo}</Badge>
        <span className="text-sm font-medium">{sucursal.nombre}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr_0.8fr]">
        <Field data-invalid={!!errors.nombre || undefined}>
          <FieldLabel htmlFor={id("nombre")}>Nombre</FieldLabel>
          <Input id={id("nombre")} aria-invalid={!!errors.nombre || undefined} {...form.register("nombre")} />
          <FieldError errors={[errors.nombre]} />
        </Field>
        <Field data-invalid={!!errors.direccion || undefined}>
          <FieldLabel htmlFor={id("direccion")}>Dirección</FieldLabel>
          <Input id={id("direccion")} aria-invalid={!!errors.direccion || undefined} {...form.register("direccion")} />
          <FieldError errors={[errors.direccion]} />
        </Field>
        <Field data-invalid={!!errors.telefono || undefined}>
          <FieldLabel htmlFor={id("telefono")}>Teléfono</FieldLabel>
          <Input
            id={id("telefono")}
            inputMode="tel"
            aria-invalid={!!errors.telefono || undefined}
            {...form.register("telefono")}
          />
          <FieldError errors={[errors.telefono]} />
        </Field>
      </div>
      {isDirty && (
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => form.reset()}>
            Descartar
          </Button>
          <Button type="submit" size="sm" disabled={guardar.isPending}>
            {guardar.isPending ? "Guardando…" : "Guardar sucursal"}
          </Button>
        </div>
      )}
    </form>
  )
}
