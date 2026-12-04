import axios from "axios"
import type { FieldValues, Path, UseFormSetError } from "react-hook-form"

import type { ApiErrorPayload } from "@/lib/http"

/**
 * Copia los errores 422 de Laravel a los campos del formulario.
 * Devuelve `true` si había errores de validación aplicables.
 */
export function applyApiValidationErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[]
): boolean {
  if (!axios.isAxiosError<ApiErrorPayload>(error) || error.response?.status !== 422) {
    return false
  }

  const errors = error.response.data?.errors ?? {}
  let applied = false

  for (const field of fields) {
    const message = errors[field]?.[0]
    if (message) {
      setError(field, { type: "server", message })
      applied = true
    }
  }

  return applied
}
