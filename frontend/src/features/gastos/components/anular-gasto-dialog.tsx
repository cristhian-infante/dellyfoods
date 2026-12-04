import { useState } from "react"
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { useAnularGasto } from "@/features/gastos/hooks/use-gastos"
import type { Gasto } from "@/features/gastos/types"
import { useUltimoNoNulo } from "@/hooks/use-ultimo-no-nulo"
import { formatMoney } from "@/lib/format"
import { getApiErrorMessage } from "@/lib/http"

interface AnularGastoDialogProps {
  gasto: Gasto | null
  onOpenChange: (open: boolean) => void
}

/** Anula un gasto con motivo. Si salió de la caja, el dinero vuelve a la caja abierta. */
export function AnularGastoDialog({ gasto: seleccionado, onOpenChange }: AnularGastoDialogProps) {
  const gasto = useUltimoNoNulo(seleccionado)
  return (
    <Dialog open={seleccionado !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {gasto && <AnularForm key={gasto.id} gasto={gasto} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function AnularForm({ gasto, onDone }: { gasto: Gasto; onDone: () => void }) {
  const [motivo, setMotivo] = useState("")
  const [error, setError] = useState<string | null>(null)
  const anular = useAnularGasto()

  const confirmar = async () => {
    if (motivo.trim().length < 3) {
      setError("Indica el motivo (mínimo 3 caracteres).")
      return
    }
    try {
      await anular.mutateAsync({ id: gasto.id, motivo: motivo.trim() })
      toast.success("Gasto anulado.", {
        description: gasto.pagado_desde_caja ? `Se devolvieron ${formatMoney(gasto.monto)} a la caja.` : undefined,
      })
      onDone()
    } catch (err) {
      setError(getApiErrorMessage(err, "No se pudo anular.", ["motivo", "caja", "gasto"]))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Anular gasto de {formatMoney(gasto.monto)}</DialogTitle>
        <DialogDescription>
          “{gasto.descripcion}” quedará anulado en el historial
          {gasto.pagado_desde_caja ? ` y se devolverán ${formatMoney(gasto.monto)} a la caja abierta` : ""}. No se
          puede deshacer.
        </DialogDescription>
      </DialogHeader>
      <Field data-invalid={!!error || undefined}>
        <FieldLabel htmlFor="anular-gasto-motivo">Motivo</FieldLabel>
        <Textarea
          id="anular-gasto-motivo"
          rows={2}
          value={motivo}
          onChange={(e) => {
            setMotivo(e.target.value)
            setError(null)
          }}
          maxLength={255}
          autoFocus
          aria-invalid={!!error}
        />
        <FieldError>{error}</FieldError>
      </Field>
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Volver
        </Button>
        <Button variant="destructive" onClick={confirmar} disabled={anular.isPending}>
          {anular.isPending ? "Procesando…" : "Anular gasto"}
        </Button>
      </DialogFooter>
    </>
  )
}
