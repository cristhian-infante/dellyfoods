import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { PlusIcon, ScanBarcodeIcon } from "lucide-react"
import { Controller, useForm, useWatch, type Path } from "react-hook-form"
import { toast } from "sonner"

import { CameraScannerDialog } from "@/components/shared/camera-scanner-dialog"
import { OptionsSelect } from "@/components/shared/options-select"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { CategoriaFormDialog } from "@/features/productos/components/categoria-form-dialog"
import {
  AFECTACION_IGV_OPTIONS,
  TIPO_PRODUCTO_OPTIONS,
  UNIDAD_CONTENIDO_OPTIONS,
  UNIDAD_LABEL,
  UNIDAD_OPTIONS,
  UNIDADES_DE_MEDIDA,
} from "@/features/productos/constants"
import { useCategorias, useGuardarProducto } from "@/features/productos/hooks/use-productos"
import {
  productoFormToPayload,
  productoSchema,
  productoToFormValues,
  type ProductoFormValues,
} from "@/features/productos/schemas"
import type { Producto } from "@/features/productos/types"
import { applyApiValidationErrors } from "@/lib/form-errors"
import { getApiErrorMessage } from "@/lib/http"

const CAMPOS = Object.keys(productoSchema.shape) as Path<ProductoFormValues>[]

interface ProductoFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Producto a editar; `null` para crear uno nuevo. */
  producto: Producto | null
}

export function ProductoFormDialog({ open, onOpenChange, producto }: ProductoFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{producto ? "Editar producto" : "Nuevo producto"}</DialogTitle>
          <DialogDescription>
            {producto
              ? `${producto.sku} · ${producto.nombre}`
              : "El stock inicial se registra después con «Ajustar stock»."}
          </DialogDescription>
        </DialogHeader>
        {open && <ProductoForm producto={producto} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function ProductoForm({ producto, onDone }: { producto: Producto | null; onDone: () => void }) {
  const [categoriaOpen, setCategoriaOpen] = useState(false)
  const [camaraOpen, setCamaraOpen] = useState(false)
  const categorias = useCategorias()
  const guardar = useGuardarProducto()

  const form = useForm<ProductoFormValues>({
    resolver: zodResolver(productoSchema),
    defaultValues: productoToFormValues(producto),
  })
  const { errors } = form.formState
  const seVende = useWatch({ control: form.control, name: "tipo" }) !== "insumo"
  const unidad = useWatch({ control: form.control, name: "unidad" })
  // Kilos, litros… ya son medida; saco, caja, paquete, unidad pueden decir cuánto contienen.
  const pideContenido = !UNIDADES_DE_MEDIDA.includes(unidad)

  const categoriaOptions = (categorias.data ?? []).map((c) => ({ value: String(c.id), label: c.nombre }))
  // Si su categoría se desactivó, se sigue mostrando para poder conservarla al editar.
  if (producto?.categoria && !categoriaOptions.some((o) => o.value === String(producto.categoria_id))) {
    categoriaOptions.push({ value: String(producto.categoria_id), label: `${producto.categoria.nombre} (inactiva)` })
  }

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const guardado = await guardar.mutateAsync({ id: producto?.id, payload: productoFormToPayload(values) })
      toast.success(producto ? "Producto actualizado." : `Producto "${guardado.nombre}" creado.`)
      onDone()
    } catch (err) {
      if (!applyApiValidationErrors(err, form.setError, CAMPOS)) {
        toast.error(getApiErrorMessage(err, "No se pudo guardar el producto."))
      }
    }
  })

  /** Input de texto/número con su label y error. */
  const textField = (
    name: Path<ProductoFormValues>,
    label: string,
    props: React.ComponentProps<"input"> = {},
    extra?: React.ReactNode
  ) => (
    <Field data-invalid={!!errors[name] || undefined}>
      <FieldLabel htmlFor={`producto-${name}`}>{label}</FieldLabel>
      <div className="flex gap-2">
        <Input id={`producto-${name}`} aria-invalid={!!errors[name]} {...props} {...form.register(name)} />
        {extra}
      </div>
      <FieldError errors={[errors[name]]} />
    </Field>
  )

  /** Select controlado con su label y error. */
  const selectField = (
    name: Path<ProductoFormValues>,
    label: string,
    options: { value: string; label: string }[],
    extra?: React.ReactNode
  ) => (
    <Field data-invalid={!!errors[name] || undefined}>
      <FieldLabel htmlFor={`producto-${name}`}>{label}</FieldLabel>
      <div className="flex gap-2">
        <Controller
          control={form.control}
          name={name}
          render={({ field }) => (
            <OptionsSelect
              id={`producto-${name}`}
              value={field.value}
              onValueChange={field.onChange}
              options={options}
              invalid={!!errors[name]}
            />
          )}
        />
        {extra}
      </div>
      <FieldError errors={[errors[name]]} />
    </Field>
  )

  return (
    <>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          {textField("sku", "SKU", { autoFocus: !producto, className: "uppercase", placeholder: "EMB-001" })}
          {textField(
            "codigo_barras",
            "Código de barras (opcional)",
            // Una pistola escribe aquí directamente; Enter no debe enviar el formulario.
            { inputMode: "numeric", onKeyDown: (e) => e.key === "Enter" && e.preventDefault() },
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setCamaraOpen(true)}
              aria-label="Escanear con la cámara"
              title="Escanear con la cámara"
            >
              <ScanBarcodeIcon />
            </Button>
          )}
          <div className="sm:col-span-2">{textField("nombre", "Nombre", { placeholder: "Jamón inglés x kg" })}</div>
          {selectField(
            "categoria_id",
            "Categoría",
            categoriaOptions,
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setCategoriaOpen(true)}
              aria-label="Nueva categoría"
              title="Nueva categoría"
            >
              <PlusIcon />
            </Button>
          )}
          {selectField("tipo", "Tipo", TIPO_PRODUCTO_OPTIONS)}
          {selectField("unidad", "Unidad de medida", UNIDAD_OPTIONS)}
          {pideContenido && (
            <Field
              className="sm:col-span-2"
              data-invalid={!!(errors.contenido_cantidad || errors.contenido_unidad) || undefined}
            >
              <FieldLabel htmlFor="producto-contenido_cantidad">
                Contenido de cada {UNIDAD_LABEL[unidad].toLowerCase()} (opcional)
              </FieldLabel>
              <div className="flex items-center gap-2">
                <span className="shrink-0 text-sm text-muted-foreground">1 {UNIDAD_LABEL[unidad].toLowerCase()} =</span>
                <Input
                  id="producto-contenido_cantidad"
                  inputMode="decimal"
                  placeholder="50"
                  className="w-28"
                  aria-invalid={!!errors.contenido_cantidad}
                  {...form.register("contenido_cantidad")}
                />
                <Controller
                  control={form.control}
                  name="contenido_unidad"
                  render={({ field }) => (
                    <OptionsSelect
                      aria-label="Unidad del contenido"
                      className="w-28"
                      value={field.value}
                      onValueChange={field.onChange}
                      options={UNIDAD_CONTENIDO_OPTIONS}
                      placeholder="kg"
                      invalid={!!errors.contenido_unidad}
                    />
                  )}
                />
              </div>
              <FieldDescription>
                Ej. 1 saco = 50 kg. Así las recetas y la producción se trabajan en kilos (el stock sigue en sacos).
              </FieldDescription>
              <FieldError errors={[errors.contenido_cantidad, errors.contenido_unidad]} />
            </Field>
          )}
          {/* Un insumo no se vende: no se pide precio de venta ni afectación IGV. */}
          {seVende && selectField("afectacion_igv", "Afectación IGV", AFECTACION_IGV_OPTIONS)}
          {seVende &&
            textField("precio_venta", "Precio de venta (S/)", { inputMode: "decimal", placeholder: "0.00" })}
          {textField("precio_costo", "Costo referencial (S/)", { inputMode: "decimal" })}
          {textField("stock_minimo", "Stock mínimo por sucursal", { inputMode: "decimal" })}
          <Field className="sm:col-span-2" data-invalid={!!errors.descripcion || undefined}>
            <FieldLabel htmlFor="producto-descripcion">Descripción (opcional)</FieldLabel>
            <Textarea id="producto-descripcion" rows={2} {...form.register("descripcion")} />
            <FieldError errors={[errors.descripcion]} />
          </Field>
        </FieldGroup>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardar.isPending}>
            {guardar.isPending ? "Guardando…" : "Guardar"}
          </Button>
        </DialogFooter>
      </form>

      <CategoriaFormDialog
        open={categoriaOpen}
        onOpenChange={setCategoriaOpen}
        onCreated={(categoria) =>
          form.setValue("categoria_id", String(categoria.id), { shouldValidate: true, shouldDirty: true })
        }
      />
      <CameraScannerDialog
        open={camaraOpen}
        onOpenChange={setCamaraOpen}
        onDetected={(codigo) =>
          form.setValue("codigo_barras", codigo, { shouldValidate: true, shouldDirty: true })
        }
        title="Escanear código de barras"
      />
    </>
  )
}
