import axios, { AxiosError } from "axios"

import { APP_CONFIG } from "@/lib/config"
import { sessionStorageService } from "@/features/auth/lib/session-storage"

/**
 * Cliente HTTP único de la aplicación.
 * - Inyecta el token Bearer en cada petición.
 * - Ante un 401 limpia la sesión y avisa al AuthProvider (ver `onUnauthorized`).
 */
export const http = axios.create({
  baseURL: APP_CONFIG.apiUrl.replace(/\/+$/, ""),
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
})

let unauthorizedHandler: (() => void) | null = null

/** Registra la acción a ejecutar cuando la API responde 401 (sesión vencida o token inválido). */
export function onUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

http.interceptors.request.use((config) => {
  const token = sessionStorageService.getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

http.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      sessionStorageService.clear()
      unauthorizedHandler?.()
    }
    return Promise.reject(error)
  }
)

/** Forma estándar de los errores de Laravel (422 de validación, 403, etc.). */
export interface ApiErrorPayload {
  message?: string
  errors?: Record<string, string[]>
}

/**
 * Obtiene un mensaje legible desde cualquier error de la API.
 * Prioriza el primer error de validación de los campos indicados.
 */
export function getApiErrorMessage(
  error: unknown,
  fallback = "Ocurrió un error inesperado.",
  fields: string[] = []
): string {
  if (!axios.isAxiosError<ApiErrorPayload>(error)) return fallback

  if (!error.response) {
    return "No se pudo conectar con el servidor. Verifica que la API esté activa."
  }

  const payload = error.response.data
  for (const field of fields) {
    const message = payload?.errors?.[field]?.[0]
    if (message) return message
  }

  return payload?.message ?? fallback
}
