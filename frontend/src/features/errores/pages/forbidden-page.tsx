import { ShieldX } from "lucide-react"
import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { PATHS } from "@/routes/paths"

/** Se muestra cuando el usuario entra a una ruta para la que no tiene permiso. */
export default function ForbiddenPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
      <ShieldX className="size-12 text-muted-foreground" aria-hidden="true" />
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">Acceso restringido</h1>
        <p className="text-sm text-muted-foreground">
          Tu usuario no tiene permiso para ver esta sección. Si crees que es un error, consulta con el administrador.
        </p>
      </div>
      <Button nativeButton={false} render={<Link to={PATHS.dashboard} />}>Volver al inicio</Button>
    </div>
  )
}
