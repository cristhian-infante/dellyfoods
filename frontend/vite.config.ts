import path from "path"
import tailwindcss from "@tailwindcss/vite"
import basicSsl from "@vitejs/plugin-basic-ssl"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

/**
 * `npm run dev:lan` (modo "lan"): sirve por HTTPS en la red local para que un celular
 * pueda usar la cámara como lector de códigos (los navegadores solo dan la cámara en HTTPS).
 * Las llamadas a /api se reenvían al backend de Laravel, así no hay problemas de CORS
 * ni de "contenido mixto" (página HTTPS llamando a una API HTTP).
 */
export default defineConfig(({ mode }) => {
  const lan = mode === "lan"

  return {
    plugins: [react(), tailwindcss(), ...(lan ? [basicSsl()] : [])],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
    server: lan
      ? {
          host: true,
          proxy: { "/api": { target: "http://localhost:8000", changeOrigin: true } },
        }
      : undefined,
  }
})
