import type { ReactNode } from "react"
import { Link } from "react-router-dom"

import { APP_CONFIG } from "@/lib/config"
import { PATHS } from "@/routes/paths"

const CURRENT_YEAR = new Date().getFullYear()

interface AuthLayoutProps {
  children: ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="relative flex min-h-svh flex-col justify-between overflow-hidden bg-background text-foreground">

      {/* Fondo */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <img
          src={APP_CONFIG.appCoverImage}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover object-center"
        />

        <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/40 to-foreground/65" />
      </div>

      {/* Encabezado */}
      <header className="relative z-10 flex items-center px-6 py-5 md:px-12">
        <Link
          to={PATHS.login}
          aria-label={`${APP_CONFIG.appName} - Inicio`}
          className="inline-flex items-center gap-3"
        >
          <img
            src={APP_CONFIG.appLogoImage}
            alt=""
            aria-hidden="true"
            className="size-20 object-contain"
          />

        </Link>
      </header>

      {/* Contenido */}
      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-6 py-8 md:px-12 lg:grid-cols-12">

        <section className="flex flex-col items-start gap-4 lg:col-span-7">
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
            Gestión inteligente para tu negocio
          </span>

          <h2 className="max-w-xl text-4xl font-extrabold tracking-tight text-foreground drop-shadow-sm sm:text-5xl lg:text-6xl">
            {APP_CONFIG.appName}
          </h2>

          <p className="max-w-xl text-lg leading-relaxed text-foreground/85 sm:text-xl">
            Gestiona ventas, producción, inventario, insumos, caja y pedidos
            desde una sola plataforma.
          </p>
        </section>

        <section className="w-full max-w-md justify-self-center lg:col-span-5 lg:justify-self-end">
          {children}
        </section>

      </main>

      {/* Footer */}
      <footer className="relative z-10 flex flex-col items-center justify-between gap-2 px-6 py-4 text-xs font-medium text-muted-foreground sm:flex-row md:px-12">
        <span>
          Sistema de gestión · {APP_CONFIG.appName}
        </span>

        <span>
          © {CURRENT_YEAR} {APP_CONFIG.appName}
        </span>
      </footer>

    </div>
  )
}
