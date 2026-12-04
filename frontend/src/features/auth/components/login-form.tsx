import { useState } from "react"
import { Link, useLocation, useNavigate, type Location } from "react-router-dom"
import { Eye, EyeOff, ShieldCheck } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { authService } from "@/features/auth/api/auth-service"
import { useAuth } from "@/features/auth/hooks/use-auth"
import type { LoginResponse } from "@/features/auth/types"
import { APP_CONFIG } from "@/lib/config"
import { getApiErrorMessage } from "@/lib/http"
import { cn } from "@/lib/utils"
import { PATHS } from "@/routes/paths"

interface LoginFormProps extends React.ComponentProps<"form"> {
  onLoginSuccess?: (data: LoginResponse) => void
  deviceName?: string
}

export function LoginForm({
  className,
  onLoginSuccess,
  deviceName = "react-web",
  ...props
}: LoginFormProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const { setSession } = useAuth()

  // Si el usuario llegó aquí desde una ruta protegida, se le devuelve a ella tras el login.
  const redirectTo =
    (location.state as { from?: Location } | null)?.from?.pathname ?? PATHS.dashboard

  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    if (!username.trim() || !password) {
      setErrorMessage("Ingresa tu usuario y contraseña.")
      return
    }

    setLoading(true)
    try {
      const data = await authService.login({
        username,
        password,
        device_name: deviceName,
      })
      setSession(data)
      onLoginSuccess?.(data)
      navigate(redirectTo, { replace: true })
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Ocurrió un error inesperado.", ["username", "password"]))
    } finally {
      setLoading(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        "flex flex-col gap-5 rounded-2xl border border-white/60 bg-[#fffaf3]/25 p-7 text-stone-900 shadow-2xl ring-1 ring-amber-950/10 backdrop-blur-xl sm:p-8",
        className
      )}
      {...props}
    >
      <FieldGroup className="gap-4">
        <div className="flex flex-col gap-1 text-left">
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Bienvenido
          </h1>
          <p className="text-sm text-stone-700">
            Ingresa tu usuario y contraseña para acceder a {APP_CONFIG.appName}.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-red-300/80 bg-red-50/90 px-3.5 py-2.5 text-xs font-medium text-red-800 backdrop-blur-xs"
          >
            {errorMessage}
          </div>
        )}

        <Field className="gap-1.5">
          <FieldLabel htmlFor="username" className="text-stone-800">
            Nombre de usuario
          </FieldLabel>
          <Input
            id="username"
            type="text"
            placeholder="ej. LPEREZ"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={loading}
            className="border-white/70 bg-white/80 text-stone-900 placeholder:text-stone-400 backdrop-blur-xs focus-visible:border-amber-600 focus-visible:bg-white focus-visible:ring-amber-600/25"
            required
          />
        </Field>

        <Field className="gap-1.5">
          <div className="flex items-center">
            <FieldLabel htmlFor="password" className="text-stone-800">
              Contraseña
            </FieldLabel>
            <Link
              to={PATHS.forgotPassword}
              className="ml-auto text-xs font-medium text-amber-800 underline-offset-4 hover:text-amber-950 hover:underline"
            >
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              className="border-white/70 bg-white/80 pr-10 text-stone-900 placeholder:text-stone-400 backdrop-blur-xs focus-visible:border-amber-600 focus-visible:bg-white focus-visible:ring-amber-600/25"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={loading}
              aria-label={
                showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
              }
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-stone-500 transition-colors hover:text-stone-900"
            >
              {showPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          </div>
        </Field>

        <Field className="pt-1">
          <Button
            type="submit"
            disabled={loading}
            className="h-10 w-full bg-amber-700 font-semibold text-white shadow-md hover:bg-amber-800"
          >
            {loading ? "Ingresando..." : "Iniciar sesión"}
          </Button>
        </Field>
      </FieldGroup>

      <div className="flex items-start gap-2.5 border-t border-stone-900/10 pt-4 text-xs leading-relaxed text-stone-700">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-amber-700" />
        <p>
          Acceso exclusivo para personal autorizado de {APP_CONFIG.appName}.
          Verifica tu usuario antes de iniciar turno.
        </p>
      </div>
    </form>
  )
}