import { zodResolver } from "@hookform/resolvers/zod"
import { LockOpenIcon } from "lucide-react"
import { useForm, useWatch, type Path } from "react-hook-form"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { TURNO_LABEL, turnoSugerido } from "@/features/caja/constants"
import { useAbrirCaja } from "@/features/caja/hooks/use-caja"
import { abrirCajaSchema, abrirFormToPayload, type AbrirCajaFormValues } from "@/features/caja/schemas"
import type { Turno } from "@/features/caja/types"
import { applyApiValidationErrors } from "@/lib/form-errors"
import { formatMoney } from "@/lib/format"
import { getApiErrorMessage } from "@/lib/http"

const CAMPOS: Path<AbrirCajaFormValues>[] = ["turno", "monto_inicial", "observaciones"]

interface AbrirCajaCardProps {
  /** Solo para el gerente: sucursal donde se abre la caja. */
  sucursalId?: number
  sucursalNombre?: string
}

/** Apertura del turno: fondo de caja (sencillo) con el que se empieza. */
export function AbrirCajaCard({ sucursalId, sucursalNombre }: AbrirCajaCardProps) {
  const abrir = useAbrirCaja()
  const form = useForm<AbrirCajaFormValues>({
    resolver: zodResolver(abrirCajaSchema),
    defaultValues: { turno: turnoSugerido(), monto_inicial: "", observaciones: "" },
  })
  const { errors } = form.formState
  const turno = useWatch({ control: form.control, name: "turno" })

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const sesion = await abrir.mutateAsync(abrirFormToPayload(values, sucursalId))
      toast.success(`Caja abierta con ${formatMoney(sesion.monto_inicial)}.`)
    } catch (err) {
      if (!applyApiValidationErrors(err, form.setError, CAMPOS)) {
        toast.error(getApiErrorMessage(err, "No se pudo abrir la caja.", ["caja", "sucursal_id"]))
      }
    }
  })

  return (
    <Card className="mx-auto w-full max-w-md">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <CardHeader>
          <CardTitle>No hay caja abierta</CardTitle>
          <CardDescription>
            Abre la caja{sucursalNombre ? ` de ${sucursalNombre}` : ""} para empezar a cobrar. Hay una
            sola caja por sucursal en cada turno.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel>Turno</FieldLabel>
              <Tabs value={turno} onValueChange={(v) => form.setValue("turno", v as Turno)}>
                <TabsList className="w-full">
                  {(Object.keys(TURNO_LABEL) as Turno[]).map((t) => (
                    <TabsTrigger key={t} value={t}>
                      {TURNO_LABEL[t]}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </Field>
            <Field data-invalid={!!errors.monto_inicial || undefined}>
              <FieldLabel htmlFor="caja-monto-inicial">Fondo inicial en efectivo (S/)</FieldLabel>
              <Input
                id="caja-monto-inicial"
                inputMode="decimal"
                placeholder="0.00"
                autoFocus
                aria-invalid={!!errors.monto_inicial}
                {...form.register("monto_inicial")}
              />
              <FieldDescription>El sencillo con el que empieza la caja. Puede ser 0.</FieldDescription>
              <FieldError errors={[errors.monto_inicial]} />
            </Field>
            <Field data-invalid={!!errors.observaciones || undefined}>
              <FieldLabel htmlFor="caja-obs">Observaciones (opcional)</FieldLabel>
              <Textarea id="caja-obs" rows={2} {...form.register("observaciones")} />
              <FieldError errors={[errors.observaciones]} />
            </Field>
          </FieldGroup>
        </CardContent>
        <CardFooter>
          <Button type="submit" className="w-full" disabled={abrir.isPending}>
            <LockOpenIcon data-icon="inline-start" />
            {abrir.isPending ? "Abriendo…" : "Abrir caja"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
