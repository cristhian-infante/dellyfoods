import { QueryClientProvider } from "@tanstack/react-query"
import { BrowserRouter } from "react-router-dom"

import { Toaster } from "@/components/ui/sonner"
import { AuthProvider } from "@/features/auth/context/auth-provider"
import { queryClient } from "@/lib/query-client"
import { AppRoutes } from "@/routes/app-routes"

/** Raíz de la aplicación: proveedores globales + rutas. */
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  )
}
