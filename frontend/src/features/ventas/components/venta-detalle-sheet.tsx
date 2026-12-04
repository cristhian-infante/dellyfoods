import { useState } from "react"
import { PencilIcon, Printer } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { usePermissions } from "@/features/auth/hooks/use-permissions"
import { PERMISSIONS } from "@/features/auth/permissions"
import { METODO_PAGO_LABEL } from "@/features/caja/constants"
import { AnularVentaDialog } from "@/features/ventas/components/anular-venta-dialog"
import { EstadoVentaBadge } from "@/features/ventas/components/estado-venta-badge"
import { TIPO_COMPROBANTE_LABEL, TIPO_DOCUMENTO_LABEL } from "@/features/ventas/constants"
import { useImprimirComprobante } from "@/features/ventas/hooks/use-imprimir-comprobante"
import { useActualizarCodigoOperacion, useVenta } from "@/features/ventas/hooks/use-ventas"
import type { PagoVenta, Venta } from "@/features/ventas/types"
import { formatDateTime, formatMoney, formatQuantity } from "@/lib/format"
import { useUltimoNoNulo } from "@/hooks/use-ultimo-no-nulo"
import { getApiErrorMessage } from "@/lib/http"

interface VentaDetalleSheetProps {
  ventaId: number | null
  onOpenChange: (open: boolean) => void
}

/** Comprobante completo: productos, totales, pagos y anulación. */
export function VentaDetalleSheet({ ventaId: seleccionado, onOpenChange }: VentaDetalleSheetProps) {
  const ventaId = useUltimoNoNulo(seleccionado)
  const { user } = useAuth()
  const { can } = usePermissions()
  const venta = useVenta(ventaId)
  const [anulando, setAnulando] = useState<Venta | null>(null)
  const imprimir = useImprimirComprobante()
  const v = venta.data && venta.data.id === ventaId ? venta.data : undefined

  // Mismo criterio que VentaController::anular.
  const puedeAnular =
    v &&
    v.estado !== "anulada" &&
    (can(PERMISSIONS.ventasAnular) || (v.estado === "pendiente_cobro" && v.vendedor_id === user?.id))

  return (
    <Sheet open={seleccionado !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            {v?.comprobante ? `${TIPO_COMPROBANTE_LABEL[v.tipo_comprobante]} ${v.comprobante}` : `Pedido #${ventaId}`}
            {v && <EstadoVentaBadge estado={v.estado} />}
          </SheetTitle>
          <SheetDescription>
            {v ? `${v.sucursal?.nombre ?? ""} · ${formatDateTime(v.emitida_en ?? v.creada_en)}` : ""}
          </SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 pb-4">
          {!v ? (
            <Skeleton className="h-64" />
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <Dato label="Cliente">
                  {v.cliente.nombre ?? "—"}
                  {v.cliente.doc_numero && (
                    <span className="block text-xs font-normal text-muted-foreground">
                      {v.cliente.doc_tipo ? TIPO_DOCUMENTO_LABEL[v.cliente.doc_tipo] : ""} {v.cliente.doc_numero}
                    </span>
                  )}
                  {v.cliente.direccion && (
                    <span className="block text-xs font-normal text-muted-foreground">{v.cliente.direccion}</span>
                  )}
                </Dato>
                <Dato label="Vendedor / Cajero">
                  {v.vendedor ?? "—"}
                  <span className="block text-xs font-normal text-muted-foreground">{v.cajero ?? "Sin cobrar"}</span>
                </Dato>
              </dl>

              {v.estado === "anulada" && (
                <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                  Anulada por {v.anulada_por} el {formatDateTime(v.anulada_en)}: {v.motivo_anulacion}
                </p>
              )}
              {v.observaciones && <p className="rounded-lg bg-muted p-3 text-sm">Nota: {v.observaciones}</p>}

              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Producto</TableHead>
                      <TableHead className="text-right">Cant.</TableHead>
                      <TableHead className="text-right">P. unit.</TableHead>
                      <TableHead className="text-right">Importe</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {v.detalles?.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell className="whitespace-normal">{d.descripcion}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatQuantity(d.cantidad)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(d.precio_unitario)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(d.subtotal)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <dl className="ml-auto grid w-60 grid-cols-2 gap-1 text-sm tabular-nums">
                {v.op_gravada > 0 && <Total label="Op. gravada" valor={v.op_gravada} />}
                {v.op_exonerada > 0 && <Total label="Op. exonerada" valor={v.op_exonerada} />}
                {v.op_inafecta > 0 && <Total label="Op. inafecta" valor={v.op_inafecta} />}
                <Total label="IGV (18%)" valor={v.igv} />
                <dt className="border-t pt-1 font-semibold">Total</dt>
                <dd className="border-t pt-1 text-right font-semibold">{formatMoney(v.total)}</dd>
              </dl>

              {!!v.pagos?.length && (
                <section className="flex flex-col gap-2">
                  <h3 className="text-sm font-medium">Pagos</h3>
                  <ul className="flex flex-col divide-y rounded-lg border">
                    {v.pagos.map((p) => (
                      <PagoItem
                        key={p.id}
                        pago={p}
                        editable={v.estado === "pagada" && can(PERMISSIONS.ventasActualizarCodigoOperacion)}
                      />
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>

        {v && (puedeAnular || v.estado !== "pendiente_cobro") && (
          <SheetFooter className="border-t">
            {v.estado !== "pendiente_cobro" && (
              <Button variant="outline" onClick={() => void imprimir(v)}>
                <Printer />
                {v.estado === "anulada" ? "Imprimir (anulado)" : "Imprimir comprobante"}
              </Button>
            )}
            {puedeAnular && (
              <Button variant="destructive" onClick={() => setAnulando(v)}>
                {v.estado === "pagada" ? "Anular venta" : "Cancelar pedido"}
              </Button>
            )}
          </SheetFooter>
        )}
        {/* Dentro del panel: base-ui lo apila como diálogo anidado (queda encima). */}
        <AnularVentaDialog venta={anulando} onOpenChange={(open) => !open && setAnulando(null)} />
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

function Total({ label, valor }: { label: string; valor: number }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{formatMoney(valor)}</dd>
    </>
  )
}

/** Un pago; el código de operación (Yape, tarjeta…) se puede completar después. */
function PagoItem({ pago, editable }: { pago: PagoVenta; editable: boolean }) {
  const [editando, setEditando] = useState(false)
  const [codigo, setCodigo] = useState(pago.codigo_operacion ?? "")
  const actualizar = useActualizarCodigoOperacion()
  const permiteCodigo = pago.metodo_pago !== "efectivo"

  const guardar = async () => {
    try {
      await actualizar.mutateAsync({ pagoId: pago.id, codigo: codigo.trim() })
      toast.success("Código de operación guardado.")
      setEditando(false)
    } catch (err) {
      toast.error(getApiErrorMessage(err, "No se pudo guardar el código.", ["codigo_operacion"]))
    }
  }

  return (
    <li className="flex flex-col gap-2 p-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{METODO_PAGO_LABEL[pago.metodo_pago]}</span>
        <span className="font-medium tabular-nums">{formatMoney(pago.monto)}</span>
      </div>
      {pago.metodo_pago === "efectivo" && pago.monto_recibido !== null && (
        <span className="text-xs text-muted-foreground tabular-nums">
          Recibido {formatMoney(pago.monto_recibido)} · Vuelto {formatMoney(pago.vuelto)}
        </span>
      )}
      {permiteCodigo &&
        (editando ? (
          <div className="flex gap-2">
            <Input
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              maxLength={50}
              placeholder="N° de operación"
              aria-label="Código de operación"
              autoFocus
              className="h-8"
            />
            <Button size="sm" onClick={guardar} disabled={!codigo.trim() || actualizar.isPending}>
              Guardar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditando(false)}>
              Cancelar
            </Button>
          </div>
        ) : (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            Op. {pago.codigo_operacion ?? "sin código"}
            {editable && (
              <Button variant="ghost" size="icon-xs" onClick={() => setEditando(true)} aria-label="Editar código">
                <PencilIcon />
              </Button>
            )}
          </span>
        ))}
    </li>
  )
}
