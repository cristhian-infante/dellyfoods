import { useState } from "react"
import { ArrowLeft, Eye, EyeOff, KeyRound } from "lucide-react"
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

export function ResetPasswordForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError("")

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.")
      return
    }

    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.")
      return
    }

    // Pendiente: integrar con el endpoint de restablecimiento.
    // No registrar contraseñas en la consola.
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
            Restablecer contraseña
          </h1>

          <p className="text-sm leading-relaxed text-muted-foreground">
            Ingresa tu nueva contraseña y confírmala para recuperar el acceso
            a tu cuenta.
          </p>
        </div>

        <Field className="gap-2">
          <FieldLabel htmlFor="password">
            Nueva contraseña
          </FieldLabel>

          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Nueva contraseña"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pr-10"
              required
              minLength={8}
            />

            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
              }
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
            >
              {showPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          </div>
        </Field>

        <Field className="gap-2">
          <FieldLabel htmlFor="confirm-password">
            Confirmar nueva contraseña
          </FieldLabel>

          <div className="relative">
            <Input
              id="confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              placeholder="Confirma tu nueva contraseña"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="pr-10"
              required
              minLength={8}
            />

            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={
                showConfirmPassword
                  ? "Ocultar confirmación"
                  : "Mostrar confirmación"
              }
              aria-pressed={showConfirmPassword}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
            >
              {showConfirmPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          </div>
        </Field>

        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}

        <Field className="gap-3 pt-1">
          <Button type="submit" className="h-11 w-full font-semibold">
            Restablecer contraseña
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