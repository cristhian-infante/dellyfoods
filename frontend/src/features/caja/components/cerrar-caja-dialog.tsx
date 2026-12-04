import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch, type Path } from "react-hook-form"
import { toast } from "sonner"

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
import { Textarea } from "@/components/ui/textarea"
import { METODO_PAGO_LABEL, METODOS_PAGO } from "@/features/caja/constants"
import { useCerrarCaja } from "@/features/caja/hooks/use-caja"
import { cerrarCajaSchema, cerrarFormToPayload, type CerrarCajaFormValues } from "@/features/caja/schemas"
import type { SesionCaja } from "@/features/caja/types"
import { applyApiValidationErrors } from "@/lib/form-errors"
import { formatMoney } from "@/lib/format"
import { getApiErrorMessage } from "@/lib/http"
import { cn } from "@/lib/utils"

const CAMPOS: Path<CerrarCajaFormValues>[] = [
  ...METODOS_PAGO.map((m) => `declarados.${m}` as const),
  "observaciones",
]

interface CerrarCajaDialogProps {
  sesion: SesionCaja
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Cierre del turno: se cuenta cada método de pago y se compara con lo que registró el sistema. */
export function CerrarCajaDialog({ sesion, open, onOpenChange }: CerrarCajaDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Cerrar caja</DialogTitle>
          <DialogDescription>
            Cuenta el efectivo y revisa Yape/Plin, tarjeta y transferencias. Ingresa lo que realmente hay.
          </DialogDescription>
        </DialogHeader>
        {open && <CerrarCajaForm sesion={sesion} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function CerrarCajaForm({ sesion, onDone }: { sesion: SesionCaja; onDone: () => void }) {
  const cerrar = useCerrarCaja()
  const form = useForm<CerrarCajaFormValues>({
    resolver: zodResolver(cerrarCajaSchema),
    defaultValues: {
      declarados: { efectivo: "", yape_plin: "", tarjeta: "", transferencia: "" },
      observaciones: "",
    },
  })
  const { errors } = form.formState
  const declarados = useWatch({ control: form.control, name: "declarados" })

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const cerrada = await cerrar.mutateAsync({ id: sesion.id, payload: cerrarFormToPayload(values) })
      const diferencia = cerrada.diferencia_efectivo ?? 0
      const mensaje =
        diferencia === 0
          ? "Caja cerrada. El efectivo cuadra."
          : `Caja cerrada. Efectivo ${diferencia > 0 ? "sobrante" : "faltante"}: ${formatMoney(Math.abs(diferencia))}.`
      if (diferencia === 0) toast.success(mensaje)
      else toast.warning(mensaje)
      onDone()
    } catch (err) {
      if (!applyApiValidationErrors(err, form.setError, CAMPOS)) {
        toast.error(getApiErrorMessage(err, "No se pudo cerrar la caja.", ["caja"]))
      }
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <FieldGroup className="gap-3">
        <div className="grid grid-cols-[1fr_7rem_7rem] items-end gap-x-3 text-xs text-muted-foreground">
          <span>Método</span>
          <span className="text-right">Sistema</span>
          <span>Contado</span>
        </div>
        {METODOS_PAGO.map((metodo) => {
          const sistema = sesion.resumen?.[metodo].saldo ?? 0
          const texto = declarados?.[metodo] ?? ""
          const contado = texto.trim() === "" ? null : Number(texto)
          const diferencia = contado === null || !Number.isFinite(contado) ? null : contado - sistema
          const error = errors.declarados?.[metodo]

          return (
            <Field key={metodo} data-invalid={!!error || undefined} className="gap-1">
              <div className="grid grid-cols-[1fr_7rem_7rem] items-center gap-x-3">
                <FieldLabel htmlFor={`declarado-${metodo}`}>{METODO_PAGO_LABEL[metodo]}</FieldLabel>
                <span className="text-right text-sm tabular-nums">{formatMoney(sistema)}</span>
                <Input
                  id={`declarado-${metodo}`}
                  inputMode="decimal"
                  placeholder="0.00"
                  autoFocus={metodo === "efectivo"}
                  aria-invalid={!!error}
                  {...form.register(`declarados.${metodo}`)}
                />
              </div>
              {diferencia !== null && Math.abs(diferencia) >= 0.005 && (
                <p
                  className={cn(
                    "text-right text-xs tabular-nums",
                    diferencia < 0 ? "text-destructive" : "text-amber-600 dark:text-amber-400"
                  )}
                >
                  {diferencia < 0 ? "Faltan" : "Sobran"} {formatMoney(Math.abs(diferencia))}
                </p>
              )}
              <FieldError errors={[error]} />
            </Field>
          )
        })}

        <Field data-invalid={!!errors.observaciones || undefined}>
          <FieldLabel htmlFor="cierre-obs">Observaciones (opcional)</FieldLabel>
          <Textarea
            id="cierre-obs"
            rows={2}
            placeholder="Ej. explica cualquier diferencia"
            {...form.register("observaciones")}
          />
          <FieldError errors={[errors.observaciones]} />
        </Field>
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={cerrar.isPending}>
          {cerrar.isPending ? "Cerrando…" : "Cerrar caja"}
        </Button>
      </DialogFooter>
    </form>
  )
}
