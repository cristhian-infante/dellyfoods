import { useState } from "react"
import { ArrowLeft, KeyRound } from "lucide-react"
import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { PATHS } from "@/routes/paths"

export function ForgotPasswordForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const [username, setUsername] = useState("")

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    // Pendiente: integrar con el endpoint de recuperación.
    console.log({ username })
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        "flex flex-col gap-6 rounded-2xl border border-border/80 bg-card/95 p-7 text-card-foreground shadow-2xl backdrop-blur-xl sm:p-8",
        className
      )}
      {...props}
    >
      <FieldGroup className="gap-5">
        <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <KeyRound className="size-5" />
        </div>

        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Recuperar contraseña
          </h1>

          <p className="text-sm leading-relaxed text-muted-foreground">
            Ingresa tu nombre de usuario para iniciar el proceso de
            recuperación de tu cuenta.
          </p>
        </div>

        <Field className="gap-2">
          <FieldLabel htmlFor="username">
            Nombre de usuario
          </FieldLabel>

          <Input
            id="username"
            type="text"
            placeholder="ej. jperez"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </Field>

        <Field className="gap-3 pt-1">
          <Button type="submit" className="h-11 w-full font-semibold">
            Recuperar contraseña
          </Button>

          <Button
            type="button"
            variant="ghost"
            className="w-full"
            nativeButton={false}
            render={<Link to={PATHS.login} />}
          >
            <ArrowLeft className="size-4" />
            Volver al inicio de sesión
          </Button>
        </Field>
      </FieldGroup>
    </form>
  )
}
