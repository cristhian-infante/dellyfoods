import axios from "axios"
import { QueryClient } from "@tanstack/react-query"

/** No reintentar errores del cliente (4xx): repetirlos no cambia el resultado. */
function shouldRetry(failureCount: number, error: unknown) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0
    if (status >= 400 && status < 500) return false
  }
  return failureCount < 2
}

/** Caché de datos del servidor compartida por toda la aplicación. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: shouldRetry,
    },
    mutations: {
      retry: false,
    },
  },
})
