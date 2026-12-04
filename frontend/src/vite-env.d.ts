/// <reference types="vite/client" />

/** Variables de entorno del frontend (archivo .env, prefijo VITE_). */
interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_APP_NAME?: string
  readonly VITE_APP_COVER_IMAGE?: string
  readonly VITE_APP_LOGO_IMAGE?: string
  readonly VITE_APP_LOGO_IMAGE_HORIZONTAL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
