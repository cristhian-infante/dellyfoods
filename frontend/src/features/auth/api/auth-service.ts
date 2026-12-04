import { http } from "@/lib/http"
import type { AuthUser, LoginPayload, LoginResponse } from "@/features/auth/types"

/**
 * Llamadas HTTP de autenticación. No toca localStorage:
 * guardar o limpiar la sesión es responsabilidad del AuthProvider.
 */
export const authService = {
  async login(payload: LoginPayload): Promise<LoginResponse> {
    const { data } = await http.post<LoginResponse>("/auth/login", {
      username: payload.username.trim(),
      password: payload.password,
      device_name: payload.device_name ?? "react-web",
    })
    return data
  },

  async me(): Promise<AuthUser> {
    const { data } = await http.get<{ user: AuthUser }>("/auth/me")
    return data.user
  },

  async logout(): Promise<void> {
    await http.post("/auth/logout")
  },
}
