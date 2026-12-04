import { useState } from "react"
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { METODO_PAGO_LABEL, METODO_PAGO_OPTIONS } from "@/features/caja/constants"
import { useCajaActual } from "@/features/caja/hooks/use-caja"
import type { MetodoPago } from "@/features/caja/types"
import { EstadoPagoBadge } from "@/features/compras/components/estado-pago-badge"
import {
  CONDICION_PAGO_LABEL,
  formatFecha,
  TIPO_COMPROBANTE_COMPRA_LABEL,
} from "@/features/compras/constants"
import { useAnularCompra, useCompra, usePagarCompra } from "@/features/compras/hooks/use-compras"
import type { Compra } from "@/features/compras/types"
import { UNIDAD_LABEL } from "@/features/productos/constants"
import { useUltimoNoNulo } from "@/hooks/use-ultimo-no-nulo"
import { formatDateTime, formatMoney, formatQuantity } from "@/lib/format"
import { getApiErrorMessage } from "@/lib/http"

interface CompraDetalleSheetProps {
  compraId: number | null
  onOpenChange: (open: boolean) => void
}

/** Compra completa: productos, totales, pago, y acciones "Marcar como pagada" y "Anular". */
export function CompraDetalleSheet({ compraId: seleccionado, onOpenChange }: CompraDetalleSheetProps) {
  const compraId = useUltimoNoNulo(seleccionado)
  const compra = useCompra(compraId)
  const [pagando, setPagando] = useState<Compra | null>(null)
  const [anulando, setAnulando] = useState<Compra | null>(null)
  const c = compra.data && compra.data.id === compraId ? compra.data : undefined
  const registrada = c?.estado === "registrada"

  return (
    <Sheet open={seleccionado !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            {c ? `${TIPO_COMPROBANTE_COMPRA_LABEL[c.tipo_comprobante]} ${c.documento}` : "Compra"}
            {c && <EstadoPagoBadge compra={c} />}
          </SheetTitle>
          <SheetDescription>
            {c ? `${c.sucursal?.nombre ?? ""} · compra del ${formatFecha(c.fecha_compra)}` : ""}
          </SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 pb-4">
          {!c ? (
            <Skeleton className="h-64" />
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <Dato label="Proveedor">
                  {c.proveedor?.nombre ?? "—"}
                  {c.proveedor?.numero_documento && (
                    <span className="block text-xs font-normal text-muted-foreground">
                      {c.proveedor.tipo_documento?.toUpperCase()} {c.proveedor.numero_documento}
                    </span>
                  )}
                </Dato>
                <Dato label="Registrada por">
                  {c.registrada_por ?? "—"}
                  <span className="block text-xs font-normal text-muted-foreground">{formatDateTime(c.creada_en)}</span>
                </Dato>
                <Dato label="Pago">
                  {CONDICION_PAGO_LABEL[c.condicion_pago]}
                  {c.metodo_pago && ` · ${METODO_PAGO_LABEL[c.metodo_pago]}`}
                  {c.pagado_desde_caja && (
                    <span className="block text-xs font-normal text-muted-foreground">Salió de la caja</span>
                  )}
                  {c.condicion_pago === "credito" && c.fecha_vencimiento && (
                    <span className="block text-xs font-normal text-muted-foreground">
                      Vence {formatFecha(c.fecha_vencimiento)}
                    </span>
                  )}
                </Dato>
                {c.pagada && c.condicion_pago === "credito" && (
                  <Dato label="Pagada">
                    {formatDateTime(c.pagada_en)}
                    <span className="block text-xs font-normal text-muted-foreground">{c.pagada_por ?? ""}</span>
                  </Dato>
                )}
              </dl>

              {c.estado === "anulada" && (
                <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                  Anulada por {c.anulada_por} el {formatDateTime(c.anulada_en)}: {c.motivo_anulacion}
                </p>
              )}
              {c.observaciones && <p className="rounded-lg bg-muted p-3 text-sm">Nota: {c.observaciones}</p>}

              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Producto</TableHead>
                      <TableHead className="text-right">Cant.</TableHead>
                      <TableHead className="text-right">Costo unit.</TableHead>
                      <TableHead className="text-right">Importe</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {c.detalles?.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell className="whitespace-normal">
                          {d.producto ?? `Producto #${d.producto_id}`}
                          {d.sku && <span className="block text-xs text-muted-foreground">{d.sku}</span>}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap tabular-nums">
                          {formatQuantity(d.cantidad)} {d.unidad ? UNIDAD_LABEL[d.unidad] : ""}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(d.costo_unitario)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(d.subtotal)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <dl className="ml-auto grid w-60 grid-cols-2 gap-1 text-sm tabular-nums">
                {c.igv > 0 && (
                  <>
                    <dt className="text-muted-foreground">Subtotal</dt>
                    <dd className="text-right">{formatMoney(c.subtotal)}</dd>
                    <dt className="text-muted-foreground">IGV (18%)</dt>
                    <dd className="text-right">{formatMoney(c.igv)}</dd>
                  </>
                )}
                <dt className="border-t pt-1 font-semibold">Total</dt>
                <dd className="border-t pt-1 text-right font-semibold">{formatMoney(c.total)}</dd>
              </dl>
            </>
          )}
        </div>

        {c && registrada && (
          <SheetFooter className="border-t">
            {!c.pagada && <Button onClick={() => setPagando(c)}>Marcar como pagada</Button>}
            <Button variant="destructive" onClick={() => setAnulando(c)}>
              Anular compra
            </Button>
          </SheetFooter>
        )}
        {/* Dentro del panel: base-ui los apila como diálogos anidados. */}
        <PagarCompraDialog compra={pagando} onOpenChange={(open) => !open && setPagando(null)} />
        <AnularCompraDialog compra={anulando} onOpenChange={(open) => !open && setAnulando(null)} />
      </SheetContent>
    </Sheet>
  )
}

function Dato({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  )
}

interface CompraDialogProps {
  compra: Compra | null
  onOpenChange: (open: boolean) => void
}

/** Compra al crédito: registra que ya se pagó (todo de una vez, sin pagos parciales). */
function PagarCompraDialog({ compra: seleccionada, onOpenChange }: CompraDialogProps) {
  const compra = useUltimoNoNulo(seleccionada)
  return (
    <Dialog open={seleccionada !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {compra && <PagarForm key={compra.id} compra={compra} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function PagarForm({ compra, onDone }: { compra: Compra; onDone: () => void }) {
  const [metodo, setMetodo] = useState<MetodoPago>("transferencia")
  const [desdeCaja, setDesdeCaja] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const pagar = usePagarCompra()
  const caja = useCajaActual(compra.sucursal?.id, metodo === "efectivo")
  const usaCaja = metodo === "efectivo" && desdeCaja
  const efectivo = caja.data?.resumen?.efectivo?.saldo
  const insuficiente = usaCaja && !caja.isPending && (!caja.data || (efectivo ?? 0) < compra.total)

  const confirmar = async () => {
    try {
      await pagar.mutateAsync({ id: compra.id, metodo_pago: metodo, pagado_desde_caja: usaCaja })
      toast.success(`Compra ${compra.documento} marcada como pagada.`)
      onDone()
    } catch (err) {
      setError(getApiErrorMessage(err, "No se pudo registrar el pago.", ["compra", "caja", "pagado_desde_caja", "metodo_pago"]))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Pagar {compra.documento}</DialogTitle>
        <DialogDescription>
          {compra.proveedor?.nombre ?? "Proveedor"} · {formatMoney(compra.total)}
        </DialogDescription>
      </DialogHeader>
      <Field>
        <FieldLabel htmlFor="pagar-metodo">Se pagó con</FieldLabel>
        <OptionsSelect
          id="pagar-metodo"
          value={metodo}
          onValueChange={(v) => {
            setMetodo((v || "efectivo") as MetodoPago)
            setError(null)
          }}
          options={METODO_PAGO_OPTIONS}
        />
      </Field>
      {metodo === "efectivo" && (
        <div className="flex items-start justify-between gap-3 rounded-lg border p-3">
          <div className="flex flex-col gap-0.5">
            <label htmlFor="pagar-desde-caja" className="text-sm font-medium">
              Dinero de la caja
            </label>
            <p className="text-xs text-muted-foreground">
              {caja.isPending
                ? "Consultando la caja…"
                : caja.data
                  ? `Hay ${formatMoney(efectivo)} en efectivo en la caja abierta.`
                  : "No hay caja abierta en esta sucursal."}
            </p>
            {insuficiente && (
              <p className="text-xs text-destructive">
                {caja.data ? "No alcanza el efectivo de la caja." : "Abre la caja o desmarca esta opción."}
              </p>
            )}
          </div>
          <Switch id="pagar-desde-caja" checked={desdeCaja} onCheckedChange={setDesdeCaja} />
        </div>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Volver
        </Button>
        <Button onClick={confirmar} disabled={pagar.isPending || insuficiente}>
          {pagar.isPending ? "Guardando…" : "Marcar como pagada"}
        </Button>
      </DialogFooter>
    </>
  )
}

/** Anula: saca del stock lo que entró y, si se pagó desde la caja, devuelve el dinero a la caja abierta. */
function AnularCompraDialog({ compra: seleccionada, onOpenChange }: CompraDialogProps) {
  const compra = useUltimoNoNulo(seleccionada)
  return (
    <Dialog open={seleccionada !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {compra && <AnularForm key={compra.id} compra={compra} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function AnularForm({ compra, onDone }: { compra: Compra; onDone: () => void }) {
  const [motivo, setMotivo] = useState("")
  const [error, setError] = useState<string | null>(null)
  const anular = useAnularCompra()

  const confirmar = async () => {
    if (motivo.trim().length < 3) {
      setError("Indica el motivo (mínimo 3 caracteres).")
      return
    }
    try {
      await anular.mutateAsync({ id: compra.id, motivo: motivo.trim() })
      toast.success(`Compra ${compra.documento} anulada.`)
      onDone()
    } catch (err) {
      setError(getApiErrorMessage(err, "No se pudo anular.", ["motivo", "caja", "compra"]))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Anular {compra.documento}</DialogTitle>
        <DialogDescription>
          Se descontará del stock lo que entró con esta compra
          {compra.pagado_desde_caja
            ? ` y se devolverán ${formatMoney(compra.total)} a la caja abierta`
            : ""}
          . No se puede deshacer.
        </DialogDescription>
      </DialogHeader>
      <Field data-invalid={!!error || undefined}>
        <FieldLabel htmlFor="anular-compra-motivo">Motivo</FieldLabel>
        <Textarea
          id="anular-compra-motivo"
          rows={2}
          value={motivo}
          onChange={(e) => {
            setMotivo(e.target.value)
            setError(null)
          }}
          maxLength={255}
          autoFocus
          aria-invalid={!!error}
        />
        <FieldError>{error}</FieldError>
      </Field>
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Volver
        </Button>
        <Button variant="destructive" onClick={confirmar} disabled={anular.isPending}>
          {anular.isPending ? "Procesando…" : "Anular compra"}
        </Button>
      </DialogFooter>
    </>
  )
}
