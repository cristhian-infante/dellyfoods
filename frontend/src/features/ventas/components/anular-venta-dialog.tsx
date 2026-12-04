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
import { useAnularVenta } from "@/features/ventas/hooks/use-ventas"
import type { Venta } from "@/features/ventas/types"
import { formatMoney } from "@/lib/format"
import { useUltimoNoNulo } from "@/hooks/use-ultimo-no-nulo"
import { getApiErrorMessage } from "@/lib/http"

interface AnularVentaDialogProps {
  venta: Venta | null
  onOpenChange: (open: boolean) => void
}

/**
 * Pedido pendiente: se cancela (no movió stock ni caja).
 * Venta pagada: se anula, devuelve el stock y registra la salida de dinero en la caja abierta.
 */
export function AnularVentaDialog({ venta: seleccionada, onOpenChange }: AnularVentaDialogProps) {
  const venta = useUltimoNoNulo(seleccionada)
  return (
    <Dialog open={seleccionada !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {venta && <AnularForm key={venta.id} venta={venta} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function AnularForm({ venta, onDone }: { venta: Venta; onDone: () => void }) {
  const [motivo, setMotivo] = useState("")
  const [error, setError] = useState<string | null>(null)
  const anular = useAnularVenta()
  const pagada = venta.estado === "pagada"
  const titulo = pagada ? `Anular ${venta.comprobante}` : `Cancelar pedido #${venta.id}`

  const confirmar = async () => {
    if (motivo.trim().length < 3) {
      setError("Indica el motivo (mínimo 3 caracteres).")
      return
    }
    try {
      await anular.mutateAsync({ id: venta.id, motivo: motivo.trim() })
      toast.success(pagada ? `Venta ${venta.comprobante} anulada.` : `Pedido #${venta.id} cancelado.`)
      onDone()
    } catch (err) {
      setError(getApiErrorMessage(err, "No se pudo anular.", ["motivo", "caja", "venta"]))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{titulo}</DialogTitle>
        <DialogDescription>
          {pagada
            ? `Se devolverá el stock y se registrará la devolución de ${formatMoney(venta.total)} en la caja abierta. No se puede deshacer.`
            : "El pedido saldrá de la cola de cobro. No afecta stock ni caja."}
        </DialogDescription>
      </DialogHeader>
      <Field data-invalid={!!error || undefined}>
        <FieldLabel htmlFor="anular-motivo">Motivo</FieldLabel>
        <Textarea
          id="anular-motivo"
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
          {anular.isPending ? "Procesando…" : pagada ? "Anular venta" : "Cancelar pedido"}
        </Button>
      </DialogFooter>
    </>
  )
}
