import { Skeleton } from "@/components/ui/skeleton"

/** Se muestra mientras carga el código de una página (lazy loading). */
export function PageLoader() {
  return (
    <div className="flex flex-col gap-4" role="status" aria-label="Cargando">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-full max-w-xl" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}
