import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useCrearCategoria } from "@/features/productos/hooks/use-productos"
import { categoriaSchema, type CategoriaFormValues } from "@/features/productos/schemas"
import type { Categoria } from "@/features/productos/types"
import { applyApiValidationErrors } from "@/lib/form-errors"
import { getApiErrorMessage } from "@/lib/http"

interface CategoriaFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: (categoria: Categoria) => void
}

/** Alta rápida de categoría (se abre desde el formulario de producto). */
export function CategoriaFormDialog({ open, onOpenChange, onCreated }: CategoriaFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Nueva categoría</DialogTitle>
          <DialogDescription>Agrupa los productos para filtrarlos y reportarlos.</DialogDescription>
        </DialogHeader>
        {/* El formulario se monta al abrir, así siempre empieza vacío. */}
        {open && <CategoriaForm onDone={() => onOpenChange(false)} onCreated={onCreated} />}
      </DialogContent>
    </Dialog>
  )
}

function CategoriaForm({
  onDone,
  onCreated,
}: {
  onDone: () => void
  onCreated?: (categoria: Categoria) => void
}) {
  const crear = useCrearCategoria()
  const form = useForm<CategoriaFormValues>({
    resolver: zodResolver(categoriaSchema),
    defaultValues: { nombre: "" },
  })
  const error = form.formState.errors.nombre

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const categoria = await crear.mutateAsync(values)
      toast.success(`Categoría "${categoria.nombre}" creada.`)
      onCreated?.(categoria)
      onDone()
    } catch (err) {
      if (!applyApiValidationErrors(err, form.setError, ["nombre"])) {
        toast.error(getApiErrorMessage(err, "No se pudo crear la categoría."))
      }
    }
  })

  return (
    // stopPropagation: este form vive en un portal pero React propaga el submit al form del producto.
    <form
      onSubmit={(e) => {
        e.stopPropagation()
        void onSubmit(e)
      }}
      className="flex flex-col gap-4"
      noValidate
    >
      <Field data-invalid={!!error || undefined}>
        <FieldLabel htmlFor="categoria-nombre">Nombre</FieldLabel>
        <Input id="categoria-nombre" autoFocus aria-invalid={!!error} {...form.register("nombre")} />
        <FieldError errors={[error]} />
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={crear.isPending}>
          {crear.isPending ? "Guardando…" : "Crear"}
        </Button>
      </DialogFooter>
    </form>
  )
}
