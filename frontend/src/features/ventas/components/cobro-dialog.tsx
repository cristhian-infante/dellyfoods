import { useEffect, useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import axios from "axios"
import { PlusIcon, XIcon } from "lucide-react"
import { Controller, useFieldArray, useForm, useWatch, type Path, type UseFormReturn } from "react-hook-form"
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
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { METODO_PAGO_OPTIONS } from "@/features/caja/constants"
import {
  BOLETA_MONTO_IDENTIFICACION,
  redondear,
  TIPO_COMPROBANTE_LABEL,
  TIPO_DOCUMENTO_OPTIONS,
} from "@/features/ventas/constants"
import { useImprimirComprobante } from "@/features/ventas/hooks/use-imprimir-comprobante"
import { useBuscarClientes, useCobrarVenta, useVenta } from "@/features/ventas/hooks/use-ventas"
import { cobroFormToPayload, crearCobroSchema, type CobroFormValues } from "@/features/ventas/schemas"
import type { TipoComprobante, Venta } from "@/features/ventas/types"
import { useUltimoNoNulo } from "@/hooks/use-ultimo-no-nulo"
import type { ApiErrorPayload } from "@/lib/http"
import { getApiErrorMessage } from "@/lib/http"
import { formatDateTime, formatMoney, formatQuantity } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Errores del backend (CobrarVentaRequest / VentaService) → campos del formulario. */
const CAMPOS_API: Record<string, Path<CobroFormValues>> = {
  tipo_comprobante: "tipo_comprobante",
  cliente_doc_tipo: "doc_tipo",
  cliente_doc_numero: "doc_numero",
  cliente_nombre: "nombre",
  cliente_direccion: "direccion",
  pagos: "pagos",
}

const BILLETES = [10, 20, 50, 100, 200]

interface CobroDialogProps {
  ventaId: number | null
  onOpenChange: (open: boolean) => void
}

/** El cajero elige comprobante, identifica al cliente si hace falta y registra los pagos. */
export function CobroDialog({ ventaId: seleccionado, onOpenChange }: CobroDialogProps) {
  const ventaId = useUltimoNoNulo(seleccionado)
  const venta = useVenta(ventaId)

  return (
    <Dialog open={seleccionado !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Cobrar pedido #{ventaId}</DialogTitle>
          <DialogDescription>
            {venta.data ? `${venta.data.vendedor ?? ""} · ${formatDateTime(venta.data.creada_en)}` : ""}
          </DialogDescription>
        </DialogHeader>
        {venta.data && venta.data.id === ventaId ? (
          <CobroForm key={venta.data.id} venta={venta.data} onDone={() => onOpenChange(false)} />
        ) : (
          <Skeleton className="h-80" />
        )}
      </DialogContent>
    </Dialog>
  )
}

function CobroForm({ venta, onDone }: { venta: Venta; onDone: () => void }) {
  const total = venta.total
  const schema = useMemo(() => crearCobroSchema(total), [total])
  const cobrar = useCobrarVenta()
  const imprimir = useImprimirComprobante()

  const form = useForm<CobroFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      tipo_comprobante: "ticket",
      doc_tipo: "dni",
      doc_numero: "",
      nombre: "",
      direccion: "",
      pagos: [{ metodo_pago: "efectivo", monto: total.toFixed(2), monto_recibido: "", codigo_operacion: "" }],
    },
  })
  const { errors } = form.formState
  const tipo = useWatch({ control: form.control, name: "tipo_comprobante" })

  const cambiarTipo = (nuevo: TipoComprobante) => {
    form.setValue("tipo_comprobante", nuevo)
    if (nuevo === "factura") form.setValue("doc_tipo", "ruc")
    else if (form.getValues("doc_tipo") === "ruc" && !form.getValues("doc_numero")) form.setValue("doc_tipo", "dni")
    form.clearErrors()
  }

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const pagada = await cobrar.mutateAsync({ id: venta.id, payload: cobroFormToPayload(values) })
      const vuelto = (pagada.pagos ?? []).reduce((sum, p) => sum + p.vuelto, 0)
      toast.success(`${TIPO_COMPROBANTE_LABEL[pagada.tipo_comprobante]} ${pagada.comprobante} emitido.`, {
        description: vuelto > 0 ? `Vuelto: ${formatMoney(vuelto)}` : undefined,
        duration: 8000,
        action: { label: "Reimprimir", onClick: () => void imprimir(pagada) },
      })
      onDone()
      void imprimir(pagada)
    } catch (err) {
      if (!aplicarErroresApi(err, form)) {
        toast.error(getApiErrorMessage(err, "No se pudo cobrar el pedido.", ["caja", "venta", "items"]))
      }
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <ResumenPedido venta={venta} />

      <FieldGroup className="gap-5">
        <Field>
          <FieldLabel>Comprobante</FieldLabel>
          <Tabs value={tipo} onValueChange={(v) => cambiarTipo(v as TipoComprobante)}>
            <TabsList className="w-full">
              {(Object.keys(TIPO_COMPROBANTE_LABEL) as TipoComprobante[]).map((t) => (
                <TabsTrigger key={t} value={t}>
                  {TIPO_COMPROBANTE_LABEL[t]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <FieldError errors={[errors.tipo_comprobante]} />
        </Field>

        {tipo !== "ticket" && <DatosCliente form={form} total={total} />}

        <Pagos form={form} total={total} />
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={cobrar.isPending}>
          {cobrar.isPending ? "Cobrando…" : `Cobrar ${formatMoney(total)}`}
        </Button>
      </DialogFooter>
    </form>
  )
}

function ResumenPedido({ venta }: { venta: Venta }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border p-3">
      <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto text-sm">
        {venta.detalles?.map((d) => (
          <li key={d.id} className="flex justify-between gap-4">
            <span>
              <span className="text-muted-foreground tabular-nums">{formatQuantity(d.cantidad)} ×</span>{" "}
              {d.descripcion}
            </span>
            <span className="tabular-nums">{formatMoney(d.subtotal)}</span>
          </li>
        ))}
      </ul>
      {venta.observaciones && (
        <p className="rounded-md bg-muted px-2 py-1 text-xs">Nota: {venta.observaciones}</p>
      )}
      <div className="flex items-end justify-between border-t pt-3">
        <span className="text-xs text-muted-foreground">
          Op. gravada {formatMoney(venta.op_gravada)} · IGV {formatMoney(venta.igv)}
        </span>
        <span className="text-2xl font-bold tabular-nums">{formatMoney(venta.total)}</span>
      </div>
    </section>
  )
}

function DatosCliente({ form, total }: { form: UseFormReturn<CobroFormValues>; total: number }) {
  const { errors } = form.formState
  const [tipo, docTipo, docNumero] = useWatch({
    control: form.control,
    name: ["tipo_comprobante", "doc_tipo", "doc_numero"],
  })
  const esFactura = tipo === "factura"
  const obligatorio = esFactura || total > BOLETA_MONTO_IDENTIFICACION

  // Autocompleta nombre y dirección si el cliente ya está registrado.
  const longitudCompleta = (esFactura || docTipo === "ruc" ? 11 : docTipo === "dni" ? 8 : 6) <= docNumero.trim().length
  const clientes = useBuscarClientes(longitudCompleta ? docNumero : "")
  const encontrado = clientes.data?.find((c) => c.numero_documento === docNumero.trim())
  useEffect(() => {
    if (!encontrado) return
    form.setValue("nombre", encontrado.nombre)
    if (encontrado.direccion) form.setValue("direccion", encontrado.direccion)
    form.clearErrors(["nombre", "direccion"])
  }, [encontrado, form])

  return (
    <fieldset className="flex flex-col gap-4 rounded-lg border p-3">
      <legend className="px-1 text-sm font-medium">
        Cliente{obligatorio ? "" : ` (opcional hasta ${formatMoney(BOLETA_MONTO_IDENTIFICACION)})`}
      </legend>
      <div className="grid gap-4 sm:grid-cols-[11rem_1fr]">
        {esFactura ? (
          <Field>
            <FieldLabel>Documento</FieldLabel>
            <Input value="RUC" disabled />
          </Field>
        ) : (
          <Field>
            <FieldLabel htmlFor="cobro-doc-tipo">Documento</FieldLabel>
            <Controller
              control={form.control}
              name="doc_tipo"
              render={({ field }) => (
                <OptionsSelect
                  id="cobro-doc-tipo"
                  value={field.value}
                  onValueChange={(v) => v && field.onChange(v)}
                  options={TIPO_DOCUMENTO_OPTIONS}
                />
              )}
            />
          </Field>
        )}
        <Field data-invalid={!!errors.doc_numero || undefined}>
          <FieldLabel htmlFor="cobro-doc-numero">Número</FieldLabel>
          <Input
            id="cobro-doc-numero"
            inputMode={docTipo === "dni" || esFactura ? "numeric" : "text"}
            autoComplete="off"
            aria-invalid={!!errors.doc_numero}
            {...form.register("doc_numero")}
          />
          {encontrado && <FieldDescription>Cliente registrado.</FieldDescription>}
          <FieldError errors={[errors.doc_numero]} />
        </Field>
      </div>
      <Field data-invalid={!!errors.nombre || undefined}>
        <FieldLabel htmlFor="cobro-nombre">{esFactura ? "Razón social" : "Nombre"}</FieldLabel>
        <Input id="cobro-nombre" autoComplete="off" aria-invalid={!!errors.nombre} {...form.register("nombre")} />
        <FieldError errors={[errors.nombre]} />
      </Field>
      {esFactura && (
        <Field data-invalid={!!errors.direccion || undefined}>
          <FieldLabel htmlFor="cobro-direccion">Dirección fiscal</FieldLabel>
          <Input
            id="cobro-direccion"
            autoComplete="off"
            aria-invalid={!!errors.direccion}
            {...form.register("direccion")}
          />
          <FieldError errors={[errors.direccion]} />
        </Field>
      )}
    </fieldset>
  )
}

function Pagos({ form, total }: { form: UseFormReturn<CobroFormValues>; total: number }) {
  const { errors } = form.formState
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "pagos" })
  const pagos = useWatch({ control: form.control, name: "pagos" })

  const pagado = redondear((pagos ?? []).reduce((sum, p) => sum + (Number(p.monto) || 0), 0))
  const falta = redondear(total - pagado)
  const vuelto = redondear(
    (pagos ?? []).reduce((sum, p) => {
      if (p.metodo_pago !== "efectivo" || p.monto_recibido === "") return sum
      return sum + Math.max(Number(p.monto_recibido) - (Number(p.monto) || 0), 0)
    }, 0)
  )

  const agregarPago = () =>
    append({
      metodo_pago: "yape_plin",
      monto: falta > 0 ? falta.toFixed(2) : "",
      monto_recibido: "",
      codigo_operacion: "",
    })

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-medium">Pagos</legend>
      {fields.map((field, i) => {
        const metodo = pagos?.[i]?.metodo_pago ?? field.metodo_pago
        const errorPago = errors.pagos?.[i]
        return (
          <div key={field.id} className="flex flex-col gap-2 rounded-lg border p-3">
            <div className="grid items-start gap-3 sm:grid-cols-[10rem_1fr_1fr_auto]">
              <Controller
                control={form.control}
                name={`pagos.${i}.metodo_pago`}
                render={({ field: f }) => (
                  <OptionsSelect
                    aria-label="Método de pago"
                    value={f.value}
                    onValueChange={(v) => v && f.onChange(v)}
                    options={METODO_PAGO_OPTIONS}
                  />
                )}
              />
              <Field data-invalid={!!errorPago?.monto || undefined} className="gap-1">
                <Input
                  inputMode="decimal"
                  placeholder="Monto"
                  aria-label="Monto"
                  aria-invalid={!!errorPago?.monto}
                  {...form.register(`pagos.${i}.monto`)}
                />
                <FieldError errors={[errorPago?.monto]} />
              </Field>
              {metodo === "efectivo" ? (
                <Field data-invalid={!!errorPago?.monto_recibido || undefined} className="gap-1">
                  <Input
                    inputMode="decimal"
                    placeholder="Recibido"
                    aria-label="Monto recibido"
                    aria-invalid={!!errorPago?.monto_recibido}
                    {...form.register(`pagos.${i}.monto_recibido`)}
                  />
                  <FieldError errors={[errorPago?.monto_recibido]} />
                </Field>
              ) : (
                <Input
                  placeholder="N° de operación (opcional)"
                  aria-label="Código de operación"
                  autoComplete="off"
                  {...form.register(`pagos.${i}.codigo_operacion`)}
                />
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => remove(i)}
                disabled={fields.length === 1}
                aria-label="Quitar pago"
              >
                <XIcon />
              </Button>
            </div>
            {metodo === "efectivo" && (
              <div className="flex flex-wrap gap-1.5">
                {BILLETES.filter((b) => b >= (Number(pagos?.[i]?.monto) || 0)).map((b) => (
                  <Button
                    key={b}
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => form.setValue(`pagos.${i}.monto_recibido`, String(b), { shouldValidate: true })}
                  >
                    S/ {b}
                  </Button>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    form.setValue(`pagos.${i}.monto_recibido`, pagos?.[i]?.monto ?? "", { shouldValidate: true })
                  }
                >
                  Exacto
                </Button>
              </div>
            )}
          </div>
        )
      })}

      {fields.length < 4 && (
        <Button type="button" variant="outline" size="sm" className="w-fit" onClick={agregarPago}>
          <PlusIcon data-icon="inline-start" />
          Dividir pago
        </Button>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
        <span className={cn("tabular-nums", falta !== 0 && "font-medium text-destructive")}>
          {falta === 0
            ? `Pagado ${formatMoney(pagado)}`
            : falta > 0
              ? `Falta ${formatMoney(falta)}`
              : `Excede en ${formatMoney(-falta)}`}
        </span>
        {vuelto > 0 && (
          <span className="text-base font-semibold tabular-nums">Vuelto {formatMoney(vuelto)}</span>
        )}
      </div>
      <FieldError errors={[errors.pagos?.root ?? (errors.pagos?.message ? errors.pagos : undefined)]} />
    </fieldset>
  )
}

/** Copia los 422 del cobro al formulario (incluye `pagos.N.campo`). */
function aplicarErroresApi(error: unknown, form: UseFormReturn<CobroFormValues>): boolean {
  if (!axios.isAxiosError<ApiErrorPayload>(error) || error.response?.status !== 422) return false
  const errores = error.response.data?.errors ?? {}
  let aplicado = false

  for (const [clave, mensajes] of Object.entries(errores)) {
    const campo = CAMPOS_API[clave] ?? (/^pagos\.\d+\.\w+$/.test(clave) ? (clave as Path<CobroFormValues>) : null)
    if (campo && mensajes[0]) {
      form.setError(campo, { type: "server", message: mensajes[0] })
      aplicado = true
    }
  }
  return aplicado
}
