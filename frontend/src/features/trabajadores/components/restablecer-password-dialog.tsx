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
import { PasswordInput } from "@/features/trabajadores/components/password-input"
import { useRestablecerPassword } from "@/features/trabajadores/hooks/use-trabajadores"
import type { Trabajador } from "@/features/trabajadores/types"
import { useUltimoNoNulo } from "@/hooks/use-ultimo-no-nulo"
import { getApiErrorMessage } from "@/lib/http"

interface RestablecerPasswordDialogProps {
  trabajador: Trabajador | null
  onOpenChange: (open: boolean) => void
}

export function RestablecerPasswordDialog({ trabajador: actual, onOpenChange }: RestablecerPasswordDialogProps) {
  // Conserva el texto mientras se anima el cierre.
  const trabajador = useUltimoNoNulo(actual)
  return (
    <Dialog open={actual !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Restablecer contraseña</DialogTitle>
          <DialogDescription>
            {trabajador?.es_yo
              ? "Cambiarás tu propia contraseña. Tus otras sesiones abiertas se cerrarán."
              : `Pon una contraseña nueva para ${trabajador?.nombre_completo ?? ""} (${trabajador?.username ?? ""}) y comunícasela. Se cerrarán sus sesiones abiertas.`}
          </DialogDescription>
        </DialogHeader>
        {actual && <Formulario key={actual.id} trabajador={actual} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function Formulario({ trabajador, onDone }: { trabajador: Trabajador; onDone: () => void }) {
  const restablecer = useRestablecerPassword()
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.")
      return
    }
    try {
      await restablecer.mutateAsync({ id: trabajador.id, password })
      toast.success(`Contraseña de ${trabajador.username} actualizada.`)
      onDone()
    } catch (err) {
      setError(getApiErrorMessage(err, "No se pudo cambiar la contraseña.", ["password"]))
    }
  }

  return (
    <form onSubmit={(e) => void guardar(e)} noValidate className="flex flex-col gap-4">
      <Field data-invalid={!!error || undefined}>
        <FieldLabel htmlFor="nueva-password">Contraseña nueva</FieldLabel>
        <PasswordInput
          id="nueva-password"
          autoFocus
          value={password}
          aria-invalid={!!error || undefined}
          onChange={(e) => {
            setPassword(e.target.value)
            setError(null)
          }}
          onGenerar={(p) => {
            setPassword(p)
            setError(null)
          }}
        />
        <FieldError>{error}</FieldError>
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={restablecer.isPending}>
          {restablecer.isPending ? "Guardando…" : "Guardar contraseña"}
        </Button>
      </DialogFooter>
    </form>
  )
}
