import { useState, type ComponentProps } from "react"
import { EyeIcon, EyeOffIcon, WandSparklesIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

/** Sin caracteres que se confunden al dictarla (0/O, 1/l/I). */
const ALFABETO = "abcdefghjkmnpqrstuvwxyz23456789"

function generarPassword(largo = 8): string {
  const valores = crypto.getRandomValues(new Uint32Array(largo))
  return Array.from(valores, (v) => ALFABETO[v % ALFABETO.length]).join("")
}

/**
 * Contraseña que el gerente escribe (o genera) y luego le dicta al trabajador:
 * por eso se puede mostrar y generar una fácil de leer.
 */
export function PasswordInput({
  onGenerar,
  ...props
}: ComponentProps<typeof Input> & { onGenerar: (password: string) => void }) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <Input {...props} type={visible ? "text" : "password"} autoComplete="new-password" className="pr-9" />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-muted-foreground hover:text-foreground"
        >
          {visible ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
        </button>
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          onGenerar(generarPassword())
          setVisible(true)
        }}
      >
        <WandSparklesIcon /> Generar
      </Button>
    </div>
  )
}
