import { useState } from "react"
import { PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { CategoriaFormDialog } from "@/features/productos/components/categoria-form-dialog"
import {
  useActualizarCategoria,
  useCategoriasTodas,
  useEliminarCategoria,
} from "@/features/productos/hooks/use-productos"
import type { Categoria } from "@/features/productos/types"
import { useUltimoNoNulo } from "@/hooks/use-ultimo-no-nulo"
import { getApiErrorMessage } from "@/lib/http"

interface CategoriasSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Gestión de categorías: renombrar, activar/desactivar y eliminar.
 * Solo se elimina una categoría sin productos; si tiene, se desactiva (deja de ofrecerse
 * al crear productos, pero los existentes la conservan).
 */
export function CategoriasSheet({ open, onOpenChange }: CategoriasSheetProps) {
  const categorias = useCategoriasTodas(open)
  const [creando, setCreando] = useState(false)
  const [eliminando, setEliminando] = useState<Categoria | null>(null)

  let contenido
  if (categorias.data) {
    contenido =
      categorias.data.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Aún no hay categorías.</p>
      ) : (
        categorias.data.map((c) => <CategoriaFila key={c.id} categoria={c} onEliminar={() => setEliminando(c)} />)
      )
  } else if (categorias.isError) {
    contenido = <p className="text-sm text-destructive">No se pudieron cargar las categorías.</p>
  } else {
    contenido = <Skeleton className="h-48" />
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>Categorías</SheetTitle>
          <SheetDescription>
            Solo se puede eliminar una categoría sin productos. Si tiene productos, desactívala: ya no se
            ofrece al crear productos y los existentes la conservan.
          </SheetDescription>
          <Button size="sm" className="mt-2 self-start" onClick={() => setCreando(true)}>
            <PlusIcon /> Nueva categoría
          </Button>
        </SheetHeader>
        <div className="flex flex-1 flex-col divide-y overflow-y-auto px-4">{contenido}</div>

        <CategoriaFormDialog open={creando} onOpenChange={setCreando} />
        <EliminarCategoriaDialog categoria={eliminando} onOpenChange={(o) => !o && setEliminando(null)} />
      </SheetContent>
    </Sheet>
  )
}

function CategoriaFila({ categoria, onEliminar }: { categoria: Categoria; onEliminar: () => void }) {
  const actualizar = useActualizarCategoria()
  const [nombre, setNombre] = useState(categoria.nombre)
  const productos = categoria.productos_count ?? 0

  const guardar = async (cambios: { nombre?: string; activo?: boolean }) => {
    try {
      const actualizada = await actualizar.mutateAsync({
        id: categoria.id,
        payload: { nombre: cambios.nombre ?? categoria.nombre, activo: cambios.activo ?? categoria.activo },
      })
      setNombre(actualizada.nombre)
      toast.success(
        cambios.activo === undefined
          ? "Categoría renombrada."
          : `Categoría "${actualizada.nombre}" ${actualizada.activo ? "activada" : "desactivada"}.`
      )
    } catch (err) {
      setNombre(categoria.nombre)
      toast.error(getApiErrorMessage(err, "No se pudo guardar la categoría.", ["nombre"]))
    }
  }

  const renombrar = () => {
    const limpio = nombre.trim()
    if (!limpio) setNombre(categoria.nombre)
    else if (limpio !== categoria.nombre) void guardar({ nombre: limpio })
  }

  return (
    <div className="flex items-center gap-3 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Input
          value={nombre}
          aria-label={`Nombre de la categoría ${categoria.nombre}`}
          className="h-8"
          disabled={actualizar.isPending}
          onChange={(e) => setNombre(e.target.value)}
          onBlur={renombrar}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur()
            if (e.key === "Escape") setNombre(categoria.nombre)
          }}
        />
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>{productos === 1 ? "1 producto" : `${productos} productos`}</span>
          {!categoria.activo && <Badge variant="secondary">Inactiva</Badge>}
        </div>
      </div>
      <Switch
        checked={categoria.activo}
        disabled={actualizar.isPending}
        aria-label={categoria.activo ? "Desactivar categoría" : "Activar categoría"}
        onCheckedChange={(activo) => void guardar({ activo })}
      />
      <Button
        variant="ghost"
        size="icon-sm"
        className="text-destructive hover:text-destructive"
        disabled={productos > 0}
        title={productos > 0 ? "Tiene productos: desactívala en lugar de eliminarla" : "Eliminar"}
        aria-label={`Eliminar ${categoria.nombre}`}
        onClick={onEliminar}
      >
        <Trash2Icon />
      </Button>
    </div>
  )
}

function EliminarCategoriaDialog({
  categoria: seleccionada,
  onOpenChange,
}: {
  categoria: Categoria | null
  onOpenChange: (open: boolean) => void
}) {
  const categoria = useUltimoNoNulo(seleccionada)
  const eliminar = useEliminarCategoria()

  const confirmar = async () => {
    if (!categoria) return
    try {
      await eliminar.mutateAsync(categoria.id)
      toast.success(`Categoría "${categoria.nombre}" eliminada.`)
    } catch (err) {
      toast.error(getApiErrorMessage(err, "No se pudo eliminar la categoría."))
    } finally {
      onOpenChange(false)
    }
  }

  return (
    <AlertDialog open={seleccionada !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar la categoría "{categoria?.nombre}"?</AlertDialogTitle>
          <AlertDialogDescription>No tiene productos. Esta acción no se puede deshacer.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={eliminar.isPending} onClick={() => void confirmar()}>
            Eliminar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
