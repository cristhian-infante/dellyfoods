import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm, useWatch, type Path } from "react-hook-form"
import { toast } from "sonner"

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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { MOTIVO_LABEL, MOTIVOS_AJUSTE, UNIDAD_LABEL } from "@/features/productos/constants"
import { useAjustarStock, useProducto, useSucursales } from "@/features/productos/hooks/use-productos"
import {
  ajusteFormToPayload,
  ajusteStockSchema,
  type AjusteStockFormValues,
} from "@/features/productos/schemas"
import type { Producto, TipoAjuste } from "@/features/productos/types"
import { applyApiValidationErrors } from "@/lib/form-errors"
import { formatQuantity } from "@/lib/format"
import { getApiErrorMessage } from "@/lib/http"

const CAMPOS: Path<AjusteStockFormValues>[] = [
  "sucursal_id",
  "tipo",
  "motivo",
  "cantidad",
  "costo_unitario",
  "observaciones",
]

interface AjusteStockDialogProps {
  producto: Producto | null
  onOpenChange: (open: boolean) => void
}

/** Inventario inicial, merma o ajuste manual de un producto. */
export function AjusteStockDialog({ producto, onOpenChange }: AjusteStockDialogProps) {
  return (
    <Dialog open={producto !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ajustar stock</DialogTitle>
          <DialogDescription>
            {producto ? `${producto.sku} · ${producto.nombre}` : ""}
          </DialogDescription>
        </DialogHeader>
        {producto && <AjusteStockForm producto={producto} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function AjusteStockForm({ producto, onDone }: { producto: Producto; onDone: () => void }) {
  const { user } = useAuth()
  const requiereSucursal = user?.sucursal_id == null // gerente: elige sucursal
  const sucursales = useSucursales()
  const detalle = useProducto(producto.id)
  const ajustar = useAjustarStock()

  const form = useForm<AjusteStockFormValues>({
    resolver: zodResolver(ajusteStockSchema),
    defaultValues: {
      requiere_sucursal: requiereSucursal,
      sucursal_id: "",
      tipo: "entrada",
      motivo: "inventario_inicial",
      cantidad: "",
      costo_unitario: "",
      observaciones: "",
    },
  })
  const { errors } = form.formState
  const [tipo, motivo, sucursalId] = useWatch({
    control: form.control,
    name: ["tipo", "motivo", "sucursal_id"],
  })

  const stocks = detalle.data?.stocks ?? []
  const stockActual = requiereSucursal
    ? stocks.find((s) => String(s.sucursal_id) === sucursalId)?.cantidad
    : stocks[0]?.cantidad
  const unidad = UNIDAD_LABEL[producto.unidad].toLowerCase()

  const cambiarTipo = (nuevo: TipoAjuste) => {
    form.setValue("tipo", nuevo)
    // El motivo debe corresponder al tipo (igual que AjusteStockRequest).
    if (!MOTIVOS_AJUSTE[nuevo].includes(form.getValues("motivo"))) {
      form.setValue("motivo", MOTIVOS_AJUSTE[nuevo][0] as AjusteStockFormValues["motivo"])
    }
  }

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const movimiento = await ajustar.mutateAsync({ id: producto.id, payload: ajusteFormToPayload(values) })
      toast.success(`Stock actualizado: ${formatQuantity(movimiento.saldo_posterior)} ${unidad}.`)
      onDone()
    } catch (err) {
      if (!applyApiValidationErrors(err, form.setError, CAMPOS)) {
        toast.error(getApiErrorMessage(err, "No se pudo registrar el ajuste.", ["producto"]))
      }
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <FieldGroup className="gap-4">
        <Tabs value={tipo} onValueChange={(v) => cambiarTipo(v as TipoAjuste)}>
          <TabsList className="w-full">
            <TabsTrigger value="entrada">Entrada</TabsTrigger>
            <TabsTrigger value="salida">Salida</TabsTrigger>
          </TabsList>
        </Tabs>

        {requiereSucursal && (
          <Field data-invalid={!!errors.sucursal_id || undefined}>
            <FieldLabel htmlFor="ajuste-sucursal">Sucursal</FieldLabel>
            <Controller
              control={form.control}
              name="sucursal_id"
              render={({ field }) => (
                <OptionsSelect
                  id="ajuste-sucursal"
                  value={field.value}
                  onValueChange={field.onChange}
                  options={(sucursales.data ?? []).map((s) => ({ value: String(s.id), label: s.nombre }))}
                  invalid={!!errors.sucursal_id}
                />
              )}
            />
            <FieldError errors={[errors.sucursal_id]} />
          </Field>
        )}

        <p className="text-sm text-muted-foreground">
          Stock actual:{" "}
          <span className="font-medium text-foreground tabular-nums">
            {requiereSucursal && !sucursalId
              ? "elige una sucursal"
              : detalle.isPending
                ? "…"
                : `${formatQuantity(stockActual ?? 0)} ${unidad}`}
          </span>
        </p>

        <Field data-invalid={!!errors.motivo || undefined}>
          <FieldLabel htmlFor="ajuste-motivo">Motivo</FieldLabel>
          <Controller
            control={form.control}
            name="motivo"
            render={({ field }) => (
              <OptionsSelect
                id="ajuste-motivo"
                value={field.value}
                onValueChange={field.onChange}
                options={MOTIVOS_AJUSTE[tipo].map((m) => ({ value: m, label: MOTIVO_LABEL[m] }))}
                invalid={!!errors.motivo}
              />
            )}
          />
          <FieldError errors={[errors.motivo]} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.cantidad || undefined}>
            <FieldLabel htmlFor="ajuste-cantidad">Cantidad ({unidad})</FieldLabel>
            <Input
              id="ajuste-cantidad"
              inputMode="decimal"
              autoFocus
              aria-invalid={!!errors.cantidad}
              {...form.register("cantidad")}
            />
            <FieldError errors={[errors.cantidad]} />
          </Field>
          {tipo === "entrada" && (
            <Field data-invalid={!!errors.costo_unitario || undefined}>
              <FieldLabel htmlFor="ajuste-costo">Costo unitario (opcional)</FieldLabel>
              <Input
                id="ajuste-costo"
                inputMode="decimal"
                aria-invalid={!!errors.costo_unitario}
                {...form.register("costo_unitario")}
              />
              <FieldError errors={[errors.costo_unitario]} />
            </Field>
          )}
        </div>

        <Field data-invalid={!!errors.observaciones || undefined}>
          <FieldLabel htmlFor="ajuste-observaciones">
            Observaciones{motivo === "ajuste_manual" ? "" : " (opcional)"}
          </FieldLabel>
          <Textarea id="ajuste-observaciones" rows={2} {...form.register("observaciones")} />
          {motivo === "ajuste_manual" && (
            <FieldDescription>Explica por qué se corrige el stock (queda en el kardex).</FieldDescription>
          )}
          <FieldError errors={[errors.observaciones]} />
        </Field>
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={ajustar.isPending}>
          {ajustar.isPending ? "Registrando…" : "Registrar"}
        </Button>
      </DialogFooter>
    </form>
  )
}
