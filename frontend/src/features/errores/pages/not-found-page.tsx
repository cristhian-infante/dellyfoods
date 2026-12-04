import { SearchX } from "lucide-react"
import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { PATHS } from "@/routes/paths"

export default function NotFoundPage() {
  return (
    <div className="flex min-h-svh flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <SearchX className="size-12 text-muted-foreground" aria-hidden="true" />
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">Página no encontrada</h1>
        <p className="text-sm text-muted-foreground">La dirección que buscas no existe o fue movida.</p>
      </div>
      <Button nativeButton={false} render={<Link to={PATHS.root} />}>Volver al inicio</Button>
    </div>
  )
}
