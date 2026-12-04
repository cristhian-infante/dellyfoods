# Autenticación, Sesión y Navegación del ERP

> **⚠️ Desactualizado (3 dic 2026):** las rutas de archivos y el código de este documento corresponden a la versión anterior.
> La estructura vigente (`features/auth/`, `lib/http.ts`, guardas con permisos, manejo de 401) está en
> [03-estructura-frontend.md](03-estructura-frontend.md).

Documentación del flujo de inicio de sesión, manejo de estado de autenticación, cierre de sesión y conexión con el sidebar utilizando **Laravel Sanctum**, **Axios** y **React Router**.

---

## 1. Cliente HTTP (`src/services/api.ts`)

Centraliza la instancia de Axios con la URL base de la API, inyección automática del token `Bearer` en cada petición y limpieza de sesión ante respuestas `401`.

```ts
import axios from "axios"
import { APP_CONFIG } from "@/lib/config"

const baseUrl = APP_CONFIG.apiUrl.replace(/\/+$/, "")

export const api = axios.create({
  baseURL: baseUrl,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("auth_token")
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("auth_token")
      localStorage.removeItem("auth_user")
    }
    return Promise.reject(error)
  }
)
```

---

## 2. Servicio de Autenticación (`src/services/authService.ts`)

Define las interfaces del usuario, payload y respuesta, y encapsula las llamadas a `/auth/login`, `/auth/me` y `/auth/logout`.

```ts
import { api } from "./api"

export interface SucursalInfo {
  id: number
  codigo: string
  nombre: string
}

export interface AuthUser {
  id: number
  name: string
  apellido: string
  tipo_documento: string
  numero_documento: string
  email: string
  username: string
  telefono: string | null
  activo: boolean
  sucursal_id: number | null
  sucursal: SucursalInfo | null
  roles: string[]
  permissions: string[]
}

export interface LoginPayload {
  username: string
  password: string
  device_name?: string
}

export interface LoginResponse {
  message: string
  token: string
  token_type: string
  user: AuthUser
}

export async function login(payload: LoginPayload): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>("/auth/login", {
    username: payload.username.trim(),
    password: payload.password,
    device_name: payload.device_name ?? "react-web",
  })

  if (data.token) {
    localStorage.setItem("auth_token", data.token)
  }
  if (data.user) {
    localStorage.setItem("auth_user", JSON.stringify(data.user))
  }

  return data
}

export async function getMe(): Promise<{ user: AuthUser }> {
  const { data } = await api.get<{ user: AuthUser }>("/auth/me")
  return data
}

export async function logout(): Promise<void> {
  try {
    await api.post("/auth/logout")
  } finally {
    localStorage.removeItem("auth_token")
    localStorage.removeItem("auth_user")
  }
}
```

---

## 3. Contexto de Autenticación (`src/context/AuthContext.tsx`)

Lee de forma síncrona el token y el usuario almacenados en `localStorage` para ingresar directamente al dashboard sin pantallas intermedias de carga, y expone `setSession` y `logout`.

```tsx
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react"
import {
  logout as logoutRequest,
  type AuthUser,
  type LoginResponse,
} from "@/services/authService"

interface AuthContextType {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  setSession: (data: LoginResponse) => void
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextType undefined |>(undefined)

function readInitialUser(): AuthUser | null {
  const raw = localStorage.getItem("auth_user")
  if (!raw) return null
  try {
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem("auth_token")
  )
  const [user, setUser] = useState<AuthUser null |>(readInitialUser)

  const setSession = useCallback((data: LoginResponse) => {
    setToken(data.token)
    setUser(data.user)
    localStorage.setItem("auth_token", data.token)
    localStorage.setItem("auth_user", JSON.stringify(data.user))
  }, [])

  const clearSession = useCallback(() => {
    setToken(null)
    setUser(null)
    localStorage.removeItem("auth_token")
    localStorage.removeItem("auth_user")
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutRequest()
    } finally {
      clearSession()
    }
  }, [clearSession])

  return (
    <AuthContext.Provider && Boolean(token isAuthenticated: logout, setSession, token, user), user, value="{{" }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error("useAuth debe usarse dentro de un AuthProvider")
  }
  return ctx
}
```

---

## 4. Guardas de Ruta (`src/components/auth/RouteGuards.tsx`)

Protege las rutas privadas redirigiendo a `/login` cuando no hay sesión activa, y redirige a `/dashboard` si ya existe una sesión al visitar rutas públicas.

```tsx
import { Navigate, Outlet } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"

export function ProtectedRoute() {
  const { isAuthenticated } = useAuth()

  if (!isAuthenticated) {
    return <Navigate replace to="/login"/>
  }

  return <Outlet/>
}

export function PublicRoute() {
  const { isAuthenticated } = useAuth()

  if (isAuthenticated) {
    return <Navigate replace to="/dashboard"/>
  }

  return <Outlet/>
}
```

---

## 5. Enrutamiento Principal (`src/App.tsx`)

Envuelve las rutas con `AuthProvider` y aplica `PublicRoute` y `ProtectedRoute`.

```tsx
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import LoginPage from "@/app/auth/login"
import ForgotPasswordPage from "@/app/auth/forgot-password"
import ResetPasswordPage from "./app/auth/reset-password"
import DashboardPage from "./app/dashboard/dashboard"
import { AuthProvider } from "@/context/AuthContext"
import { ProtectedRoute, PublicRoute } from "@/components/auth/RouteGuards"

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate replace to="/dashboard"/>} />

          <Route element={<PublicRoute/>}>
            <Route path="/login" element={<LoginPage/>} />
            <Route path="/forgot-password" element={<ForgotPasswordPage/>} />
            <Route path="/reset-password" element={<ResetPasswordPage/>} />
          </Route>

          <Route element={<ProtectedRoute/>}>
            <Route path="/dashboard/*" element={<DashboardPage/>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
```

---

## 6. Formulario de Login (`src/components/login-form.tsx`)

Envía `username`, `password` y `device_name` mediante `login()`, prioriza los mensajes devueltos por el backend en respuestas `422` y `403`, actualiza el contexto con `setSession()` y navega a `/dashboard`.

```tsx
import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import axios from "axios"
import { Eye, EyeOff, ShieldCheck } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/context/AuthContext"
import { APP_CONFIG } from "@/lib/config"
import { cn } from "@/lib/utils"
import { login, type LoginResponse } from "@/services/authService"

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
  const { setSession } = useAuth()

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
      const data = await login({
        username,
        password,
        device_name: deviceName,
      })
      setSession(data)
      onLoginSuccess?.(data)
      navigate("/dashboard", { replace: true })
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status
        const payload = error.response?.data as
          | { message?: string; errors?: Record<string, string[]> }
          | undefined

        if (status === 422) {
          setErrorMessage(
            payload?.errors?.username?.[0] ??
              payload?.errors?.password?.[0] ??
              payload?.message ??
              "Error de validación."
          )
        } else if (status === 403 || !error.response) {
          setErrorMessage(
            payload?.message ??
              "No se pudo conectar con el servidor. Verifica que la API esté activa."
          )
        } else {
          setErrorMessage(payload?.message ?? "Ocurrió un error inesperado.")
        }
      } else {
        setErrorMessage("Ocurrió un error inesperado.")
      }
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
          <FieldLabel className="text-stone-800" htmlFor="username">
            Nombre de usuario
          </FieldLabel>
          <Input autoComplete="username" id="username" onChange="{(e)" placeholder="ej. LPEREZ" type="text" value="{username}"> setUsername(e.target.value)}
            disabled={loading}
            className="border-white/70 bg-white/80 text-stone-900 placeholder:text-stone-400 backdrop-blur-xs focus-visible:border-amber-600 focus-visible:bg-white focus-visible:ring-amber-600/25"
            required
          />
        </Field>

        <Field className="gap-1.5">
          <div className="flex items-center">
            <FieldLabel className="text-stone-800" htmlFor="password">
              Contraseña
            </FieldLabel>
            <Link className="ml-auto text-xs font-medium text-amber-800 underline-offset-4 hover:text-amber-950 hover:underline" to="/forgot-password">
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
          <div className="relative">
            <Input "password"} "text" : ? autoComplete="current-password" id="password" onChange="{(e)" placeholder="••••••••" type="{showPassword" value="{password}"> setPassword(e.target.value)}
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
                <EyeOff className="size-4"/>
              ) : (
                <Eye className="size-4"/>
              )}
            </button>
          </div>
        </Field>

        <Field className="pt-1">
          <Button className="h-10 w-full bg-amber-700 font-semibold text-white shadow-md hover:bg-amber-800" disabled="{loading}" type="submit">
            {loading ? "Ingresando..." : "Iniciar sesión"}
          </Button>
        </Field>
      </FieldGroup>

      <div className="flex items-start gap-2.5 border-t border-stone-900/10 pt-4 text-xs leading-relaxed text-stone-700">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-amber-700"/>
        <p>
          Acceso exclusivo para personal autorizado de {APP_CONFIG.appName}.
          Verifica tu usuario antes de iniciar turno.
        </p>
      </div>
    </form>
  )
}
```

---

## 7. Cierre de Sesión, Iniciales y Sidebar Separados

### `src/hooks/useLogout.ts`

```ts
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"

export function useLogout() {
  const navigate = useNavigate()
  const { logout } = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)

  const handleLogout = async () => {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      await logout()
      navigate("/login", { replace: true })
    } finally {
      setLoggingOut(false)
    }
  }

  return { handleLogout, loggingOut }
}
```

### `src/lib/initials.ts`

```ts
export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "US"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}
```

### `src/components/nav-user.tsx`

```tsx
"use client"

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { useAuth } from "@/context/AuthContext"
import { useLogout } from "@/hooks/useLogout"
import { getInitials } from "@/lib/initials"
import type { AuthUser } from "@/services/authService"
import {
  ChevronsUpDownIcon,
  BadgeCheckIcon,
  BellIcon,
  LogOutIcon,
} from "lucide-react"

interface NavUserProps {
  user?: Partial<AuthUser> & { name?: string; email?: string; avatar?: string }
  avatar?: string
}

export function NavUser({ user: propUser, avatar }: NavUserProps) {
  const { isMobile } = useSidebar()
  const { user: authUser } = useAuth()
  const { handleLogout, loggingOut } = useLogout()

  const displayName =
    [propUser?.name ?? authUser?.name, propUser?.apellido ?? authUser?.apellido]
      .filter(Boolean)
      .join(" ")
      .trim() ||
    propUser?.username ||
    authUser?.username ||
    "Usuario"

  const subtitle =
    propUser?.sucursal?.nombre ||
    authUser?.sucursal?.nombre ||
    propUser?.email ||
    authUser?.email ||
    "Sin sucursal"

  const avatarSrc = propUser?.avatar ?? avatar ?? ""
  const initials = getInitials(displayName)

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton className="aria-expanded:bg-muted" size="lg"/>
            }
          >
            <Avatar>
              <AvatarImage alt="{displayName}" src="{avatarSrc}"/>
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{displayName}</span>
              <span className="truncate text-xs text-muted-foreground">
                {subtitle}
              </span>
            </div>
            <ChevronsUpDownIcon className="ml-auto size-4"/>
          </DropdownMenuTrigger>
          <DropdownMenuContent "bottom" "right"} : ? align="end" className="min-w-56 rounded-lg" side="{isMobile" sideOffset="{4}">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                  <Avatar>
                    <AvatarImage alt="{displayName}" src="{avatarSrc}"/>
                    <AvatarFallback>{initials}</AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{displayName}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {subtitle}
                    </span>
                  </div>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator/>
            <DropdownMenuGroup>
              <DropdownMenuItem>
                <BadgeCheckIcon/>
                Cuenta
              </DropdownMenuItem>
              <DropdownMenuItem>
                <BellIcon/>
                Notificaciones
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator/>
            <DropdownMenuItem className="text-red-600 focus:text-red-600" disabled="{loggingOut}" onClick="{handleLogout}">
              <LogOutIcon/>
              {loggingOut ? "Cerrando sesión..." : "Cerrar sesión"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
```

### `src/config/navigation.tsx`

```tsx
import {
  BarChart3,
  Boxes,
  ChefHat,
  Home,
  PackagePlus,
  Receipt,
  Settings,
  ShoppingCart,
  Truck,
  Wallet,
} from "lucide-react"

export interface NavItemConfig {
  title: string
  url: string
  icon: React.ReactNode
  items?: {
    title: string
    url: string
  }[]
}

export const NAV_MAIN: NavItemConfig[] = [
  {
    title: "Dashboard",
    url: "/dashboard",
    icon: <Home/>,
  },
  {
    title: "Ventas",
    url: "#",
    icon: <ShoppingCart/>,
  },
  {
    title: "Caja",
    url: "#",
    icon: <Wallet/>,
  },
  {
    title: "Inventario",
    url: "#",
    icon: <Boxes/>,
  },
  {
    title: "Compras",
    url: "#",
    icon: <PackagePlus/>,
  },
  {
    title: "Producción",
    url: "#",
    icon: <ChefHat/>,
  },
  {
    title: "Gastos",
    url: "#",
    icon: <Receipt/>,
  },
  {
    title: "Reportes",
    url: "#",
    icon: <BarChart3/>,
  },
  {
    title: "Proveedores",
    url: "#",
    icon: <Truck/>,
  },
  {
    title: "Configuración",
    url: "#",
    icon: <Settings/>,
    items: [
      {
        title: "General",
        url: "#",
      },
      {
        title: "Trabajadores",
        url: "#",
      },
      {
        title: "Seguridad",
        url: "#",
      },
    ],
  },
]
```

### `src/components/app-sidebar.tsx`

```tsx
"use client"

import * as React from "react"
import { Link } from "react-router-dom"

import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { NAV_MAIN } from "@/config/navigation"
import { APP_CONFIG } from "@/lib/config"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar variant="inset" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link to="/dashboard"/>}>
              <img
                src={APP_CONFIG.appLogoImageHorizontal}
                alt={`Logo de ${APP_CONFIG.appName}`}
                className="h-10 w-full object-contain object-center"
              />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items="{NAV_MAIN}"/>
      </SidebarContent>
      <SidebarFooter>
        <NavUser/>
      </SidebarFooter>
    </Sidebar>
  )
}
```