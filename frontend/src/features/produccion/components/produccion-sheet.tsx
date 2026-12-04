import { useState } from "react"
import axios from "axios"
import { PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { OptionsSelect } from "@/components/shared/options-select"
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
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { formatFecha, hoyLocal } from "@/features/compras/constants"
import { EstadoProduccionBadge } from "@/features/produccion/components/estado-produccion-badge"
import { ProductoBuscador } from "@/features/produccion/components/producto-buscador"
import { TURNO_LABEL, TURNO_OPTIONS, turnoActual } from "@/features/produccion/constants"
import {
  useAnularProduccion,
  useCompletarProduccion,
  useGuardarProduccion,
  useProduccion,
  useRecetasActivas,
  useStockInsumos,
} from "@/features/produccion/hooks/use-produccion"
import type { Produccion, ProduccionPayload, Receta, Turno } from "@/features/produccion/types"
import { UNIDAD_LABEL } from "@/features/productos/constants"
import {
  aContenido,
  type ConContenido,
  deContenido,
  describirContenido,
  formatConContenido,
  tieneContenido,
  unidadDeTrabajo,
} from "@/features/productos/contenido"
import type { UnidadMedida } from "@/features/productos/types"
import { useUltimoNoNulo } from "@/hooks/use-ultimo-no-nulo"
import { formatCosto, formatDateTime, formatQuantity } from "@/lib/format"
import type { ApiErrorPayload } from "@/lib/http"
import { getApiErrorMessage } from "@/lib/http"
import { cn } from "@/lib/utils"

const SIN_RECETA = "sin_receta"

interface ConsumoLinea extends ConContenido {
  insumoId: number
  nombre: string
  /** Cantidad teórica por unidad producida (0 si el insumo no está en la receta). */
  porUnidad: number
  /** Costo actual del insumo (para el costo estimado); null si no se conoce. */
  costo: number | null
  /** Lo usado, en la unidad de trabajo (kg si el insumo tiene contenido). */
  real: string
  /** El usuario cambió el real: ya no se recalcula al cambiar la cantidad. */
  editado: boolean
}

interface ItemLinea {
  productoId: number
  nombre: string
  unidad: UnidadMedida | null
  recetaId: string
  cantidad: string
  consumos: ConsumoLinea[]
}

const redondear4 = (n: number) => Math.round(n * 10_000) / 10_000
/** Teórico en la unidad del insumo (sacos). */
const teorica = (c: ConsumoLinea, cantidad: string) => redondear4(c.porUnidad * (Number(cantidad) || 0))
/** Teórico como texto del input (kg si tiene contenido). */
const teoricaTexto = (c: ConsumoLinea, cantidad: string) => String(aContenido(teorica(c, cantidad), c))
/** Lo usado en la unidad del insumo (lo que guarda la API). */
const realBase = (c: ConsumoLinea) => deContenido(Number(c.real) || 0, c)

function consumosDeReceta(receta: Receta | undefined, cantidad: string): ConsumoLinea[] {
  if (!receta || !(receta.cantidad_rendimiento > 0)) return []
  return (receta.insumos ?? []).map((i) => {
    const linea: ConsumoLinea = {
      insumoId: i.insumo_producto_id,
      nombre: i.insumo ?? `#${i.insumo_producto_id}`,
      unidad: i.unidad,
      contenido_cantidad: i.contenido_cantidad,
      contenido_unidad: i.contenido_unidad,
      porUnidad: i.cantidad / receta.cantidad_rendimiento,
      costo: i.costo_unitario,
      real: "",
      editado: false,
    }
    return { ...linea, real: teoricaTexto(linea, cantidad) }
  })
}

interface ProduccionSheetProps {
  /** null = cerrado; "nueva" = crear; número = ver/editar esa orden. */
  abierta: number | "nueva" | null
  onOpenChange: (open: boolean) => void
  /** Sucursal donde se produce (para mostrar stock). */
  sucursalId?: number
  /** Solo el gerente la envía a la API. */
  sucursalParam?: number
}

/** Orden de producción: armar/editar el borrador, completarla o anularla; o verla si ya está cerrada. */
export function ProduccionSheet({ abierta: seleccion, onOpenChange, sucursalId, sucursalParam }: ProduccionSheetProps) {
  const abierta = useUltimoNoNulo(seleccion)
  const produccion = useProduccion(typeof abierta === "number" ? abierta : null)
  const p = typeof abierta === "number" && produccion.data?.id === abierta ? produccion.data : undefined
  const cerrar = () => onOpenChange(false)

  return (
    <Sheet open={seleccion !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-3xl">
        {abierta === "nueva" ? (
          <OrdenForm key="nueva" produccion={null} sucursalId={sucursalId} sucursalParam={sucursalParam} onDone={cerrar} />
        ) : !p ? (
          <>
            <SheetHeader>
              <SheetTitle>Producción #{abierta}</SheetTitle>
              <SheetDescription />
            </SheetHeader>
            <div className="px-4">
              <Skeleton className="h-64" />
            </div>
          </>
        ) : p.estado === "borrador" ? (
          <OrdenForm key={`${p.id}-${p.creada_en}`} produccion={p} sucursalId={sucursalId} onDone={cerrar} />
        ) : (
          <OrdenDetalle produccion={p} />
        )}
      </SheetContent>
    </Sheet>
  )
}

// ---------------------------------------------------------------------------------------------

interface OrdenFormProps {
  produccion: Produccion | null
  sucursalId?: number
  sucursalParam?: number
  onDone: () => void
}

function OrdenForm({ produccion, sucursalId, sucursalParam, onDone }: OrdenFormProps) {
  const recetas = useRecetasActivas()
  const guardar = useGuardarProduccion()
  const completar = useCompletarProduccion()
  const [fecha, setFecha] = useState(produccion?.fecha_produccion ?? hoyLocal())
  const [turno, setTurno] = useState<Turno>(produccion?.turno ?? turnoActual())
  const [observaciones, setObservaciones] = useState(produccion?.observaciones ?? "")
  const [items, setItems] = useState<ItemLinea[]>(() =>
    (produccion?.detalles ?? []).map((d) => ({
      productoId: d.producto_id,
      nombre: d.producto ?? `#${d.producto_id}`,
      unidad: d.unidad,
      recetaId: d.receta_id ? String(d.receta_id) : SIN_RECETA,
      cantidad: String(d.cantidad_producida),
      consumos: d.consumos.map((c) => ({
        insumoId: c.insumo_producto_id,
        nombre: c.insumo ?? `#${c.insumo_producto_id}`,
        unidad: c.unidad,
        contenido_cantidad: c.contenido_cantidad,
        contenido_unidad: c.contenido_unidad,
        porUnidad: d.cantidad_producida > 0 ? c.cantidad_teorica / d.cantidad_producida : 0,
        costo: null,
        real: String(aContenido(c.cantidad_real, c)),
        editado: c.cantidad_real !== c.cantidad_teorica,
      })),
    }))
  )
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [confirmando, setConfirmando] = useState(false)
  const [anulando, setAnulando] = useState(false)

  const recetasDe = (productoId: number) => (recetas.data ?? []).filter((r) => r.producto_id === productoId)
  const recetaPorId = (id: string) => (recetas.data ?? []).find((r) => String(r.id) === id)
  // Costos de insumos conocidos por las recetas (los consumos que vienen del servidor no traen costo).
  const costoInsumo = (c: ConsumoLinea) =>
    c.costo ??
    (recetas.data ?? []).flatMap((r) => r.insumos ?? []).find((i) => i.insumo_producto_id === c.insumoId)?.costo_unitario ??
    null

  const actualizarItem = (productoId: number, cambio: (item: ItemLinea) => ItemLinea) =>
    setItems((prev) => prev.map((it) => (it.productoId === productoId ? cambio(it) : it)))

  const agregarProducto = (p: { id: number; nombre: string; unidad: UnidadMedida }) => {
    const receta = recetasDe(p.id)[0]
    const cantidad = receta ? String(receta.cantidad_rendimiento) : ""
    setItems((prev) => [
      ...prev,
      {
        productoId: p.id,
        nombre: p.nombre,
        unidad: p.unidad,
        recetaId: receta ? String(receta.id) : SIN_RECETA,
        cantidad,
        consumos: consumosDeReceta(receta, cantidad),
      },
    ])
    setErrores((e) => ({ ...e, items: "" }))
  }

  const cambiarCantidad = (it: ItemLinea, cantidad: string) =>
    actualizarItem(it.productoId, (x) => ({
      ...x,
      cantidad,
      consumos: x.consumos.map((c) => (c.editado ? c : { ...c, real: teoricaTexto(c, cantidad) })),
    }))

  const cambiarReceta = (it: ItemLinea, recetaId: string) =>
    actualizarItem(it.productoId, (x) => ({
      ...x,
      recetaId,
      // Los insumos agregados a mano (sin teórico) se conservan.
      consumos: [
        ...consumosDeReceta(recetaPorId(recetaId), x.cantidad),
        ...x.consumos.filter((c) => c.porUnidad === 0),
      ].filter((c, i, arr) => arr.findIndex((o) => o.insumoId === c.insumoId) === i),
    }))

  const lineasInvalidas =
    items.some((it) => !(Number(it.cantidad) > 0)) ||
    items.some((it) => it.consumos.some((c) => c.real === "" || !(Number(c.real) >= 0)))

  const payload = (): ProduccionPayload => ({
    sucursal_id: sucursalParam,
    fecha_produccion: fecha,
    turno,
    observaciones: observaciones.trim() || null,
    items: items.map((it) => ({
      producto_id: it.productoId,
      receta_id: it.recetaId === SIN_RECETA ? null : Number(it.recetaId),
      cantidad_producida: Number(it.cantidad),
      consumos: it.consumos.map((c) => ({ insumo_producto_id: c.insumoId, cantidad_real: realBase(c) })),
    })),
  })

  const validar = () => {
    if (items.length === 0) {
      setErrores({ items: "Agrega al menos un producto a producir." })
      return false
    }
    return !lineasInvalidas
  }

  const manejarError = (err: unknown, mensaje: string) => {
    const apiErrors =
      axios.isAxiosError<ApiErrorPayload>(err) && err.response?.status === 422 ? err.response.data?.errors : null
    if (apiErrors) setErrores(Object.fromEntries(Object.entries(apiErrors).map(([k, v]) => [k, v[0]])))
    toast.error(getApiErrorMessage(err, mensaje, ["produccion", "fecha_produccion", "items", "sucursal_id"]), {
      duration: 8000,
    })
  }

  const guardarBorrador = async () => {
    if (!validar()) return
    try {
      const p = await guardar.mutateAsync({ id: produccion?.id, payload: payload() })
      toast.success(produccion ? "Borrador actualizado." : `Orden #${p.id} guardada como borrador.`, {
        description: "No mueve stock hasta que la completes.",
      })
      onDone()
    } catch (err) {
      manejarError(err, "No se pudo guardar la orden.")
    }
  }

  const completarOrden = async () => {
    setConfirmando(false)
    if (!validar()) return
    let id = produccion?.id
    try {
      if (!id) id = (await guardar.mutateAsync({ payload: payload() })).id
      await completar.mutateAsync({ id, payload: payload() })
      toast.success(`Producción #${id} completada.`, {
        description: "Se descontaron los insumos y se sumó el stock de lo producido.",
      })
      onDone()
    } catch (err) {
      manejarError(
        err,
        !produccion && id ? `La orden #${id} quedó como borrador, pero no se pudo completar.` : "No se pudo completar."
      )
    }
  }

  // Resumen para la confirmación: lo que entra y lo que sale.
  // Total usado por insumo (en la unidad del insumo) en toda la orden.
  const totalInsumos = new Map<number, { nombre: string; insumo: ConContenido; cantidad: number }>()
  for (const it of items) {
    for (const c of it.consumos) {
      const actual = totalInsumos.get(c.insumoId)
      totalInsumos.set(c.insumoId, {
        nombre: c.nombre,
        insumo: c,
        cantidad: redondear4((actual?.cantidad ?? 0) + realBase(c)),
      })
    }
  }
  const stockInsumos = useStockInsumos([...totalInsumos.keys()], sucursalId)
  /** Stock del insumo y lo que quedaría después de esta orden. */
  const stockDe = (insumoId: number) => {
    const stock = stockInsumos.data?.get(insumoId)
    const total = totalInsumos.get(insumoId)
    if (stock === undefined || !total) return null
    return { stock, queda: redondear4(stock - total.cantidad), insumo: total.insumo }
  }

  const ocupado = guardar.isPending || completar.isPending
  const error = (campo: string) =>
    errores[campo] ? <p className="text-sm text-destructive">{errores[campo]}</p> : null

  return (
    <>
      <SheetHeader>
        <SheetTitle className="flex items-center gap-2">
          {produccion ? `Producción #${produccion.id}` : "Nueva orden de producción"}
          {produccion && <EstadoProduccionBadge estado={produccion.estado} />}
        </SheetTitle>
        <SheetDescription>
          Arma la orden como borrador. Al terminar, ajusta lo realmente producido y los insumos usados, y complétala:
          recién ahí se mueve el stock.
        </SheetDescription>
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 pb-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field>
            <FieldLabel htmlFor="prod-fecha">Fecha</FieldLabel>
            <Input id="prod-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
            {error("fecha_produccion")}
          </Field>
          <Field>
            <FieldLabel htmlFor="prod-turno">Turno</FieldLabel>
            <OptionsSelect
              id="prod-turno"
              value={turno}
              onValueChange={(v) => setTurno((v || "manana") as Turno)}
              options={TURNO_OPTIONS}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="prod-obs">Observaciones</FieldLabel>
            <Input
              id="prod-obs"
              value={observaciones}
              maxLength={500}
              onChange={(e) => setObservaciones(e.target.value)}
            />
          </Field>
        </div>

        {errores.produccion && (
          <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{errores.produccion}</p>
        )}

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">¿Qué se produce?</span>
          <ProductoBuscador
            soloTerminados
            sucursalId={sucursalId}
            placeholder="Agregar producto a producir"
            excluir={items.map((it) => it.productoId)}
            onSelect={agregarProducto}
          />
          {error("items")}
        </div>

        {items.map((it, idx) => {
          const opcionesReceta = [
            ...recetasDe(it.productoId).map((r) => ({ value: String(r.id), label: r.nombre })),
            ...(it.recetaId !== SIN_RECETA && !recetaPorId(it.recetaId)
              ? [{ value: it.recetaId, label: "Receta inactiva" }]
              : []),
            { value: SIN_RECETA, label: "Sin receta" },
          ]
          const costos = it.consumos.map((c) => ({ c, costo: costoInsumo(c) }))
          const costoConocido = costos.every((x) => x.costo !== null)
          const costoTotal = costos.reduce((s, x) => s + realBase(x.c) * (x.costo ?? 0), 0)
          const cantidad = Number(it.cantidad)

          return (
            <section key={it.productoId} className="flex flex-col gap-3 rounded-lg border p-3">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-medium">{it.nombre}</p>
                  {errores[`items.${idx}.producto_id`] && (
                    <p className="text-xs text-destructive">{errores[`items.${idx}.producto_id`]}</p>
                  )}
                </div>
                <Field className="w-44">
                  <FieldLabel htmlFor={`prod-receta-${it.productoId}`}>Receta</FieldLabel>
                  <OptionsSelect
                    id={`prod-receta-${it.productoId}`}
                    value={it.recetaId}
                    onValueChange={(v) => cambiarReceta(it, v || SIN_RECETA)}
                    options={opcionesReceta}
                  />
                </Field>
                <Field className="w-40">
                  <FieldLabel htmlFor={`prod-cant-${it.productoId}`}>Cantidad</FieldLabel>
                  <div className="flex items-center gap-1">
                    <Input
                      id={`prod-cant-${it.productoId}`}
                      inputMode="decimal"
                      value={it.cantidad}
                      className={cn(!(cantidad > 0) && "border-destructive")}
                      onChange={(e) => cambiarCantidad(it, e.target.value)}
                    />
                    <span className="text-xs text-muted-foreground">{it.unidad ? UNIDAD_LABEL[it.unidad] : ""}</span>
                  </div>
                </Field>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Quitar ${it.nombre}`}
                  onClick={() => setItems((prev) => prev.filter((x) => x.productoId !== it.productoId))}
                >
                  <Trash2Icon />
                </Button>
              </div>

              {it.consumos.length > 0 && (
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Insumo</TableHead>
                        <TableHead className="text-right">Según receta</TableHead>
                        <TableHead className="w-36">Usado (real)</TableHead>
                        <TableHead className="text-right">En stock</TableHead>
                        <TableHead className="w-10" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {it.consumos.map((c) => (
                        <TableRow key={c.insumoId}>
                          <TableCell className="whitespace-normal">
                            {c.nombre}
                            {tieneContenido(c) && (
                              <span className="block text-xs text-muted-foreground">{describirContenido(c)}</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap text-muted-foreground tabular-nums">
                            {c.porUnidad > 0 ? (
                              <>
                                {formatConContenido(teorica(c, it.cantidad), c)}
                                {tieneContenido(c) && (
                                  <span className="block text-xs">
                                    {formatQuantity(teorica(c, it.cantidad))}{" "}
                                    {c.unidad ? UNIDAD_LABEL[c.unidad].toLowerCase() : ""}
                                  </span>
                                )}
                              </>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Input
                                value={c.real}
                                inputMode="decimal"
                                aria-label={`Cantidad usada de ${c.nombre}`}
                                className={cn(
                                  "h-8 w-24",
                                  (c.real === "" || !(Number(c.real) >= 0)) && "border-destructive"
                                )}
                                onChange={(e) =>
                                  actualizarItem(it.productoId, (x) => ({
                                    ...x,
                                    consumos: x.consumos.map((o) =>
                                      o.insumoId === c.insumoId ? { ...o, real: e.target.value, editado: true } : o
                                    ),
                                  }))
                                }
                              />
                              <span className="text-xs text-muted-foreground">{unidadDeTrabajo(c)}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right text-xs whitespace-nowrap tabular-nums">
                            <StockInsumo info={stockDe(c.insumoId)} />
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Quitar ${c.nombre}`}
                              onClick={() =>
                                actualizarItem(it.productoId, (x) => ({
                                  ...x,
                                  consumos: x.consumos.filter((o) => o.insumoId !== c.insumoId),
                                }))
                              }
                            >
                              <Trash2Icon />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <ProductoBuscador
                  className="min-w-0 flex-1 basis-56"
                  sucursalId={sucursalId}
                  placeholder="Agregar otro insumo usado"
                  excluir={[it.productoId, ...it.consumos.map((c) => c.insumoId)]}
                  onSelect={(p) =>
                    actualizarItem(it.productoId, (x) => ({
                      ...x,
                      consumos: [
                        ...x.consumos,
                        {
                          insumoId: p.id,
                          nombre: p.nombre,
                          unidad: p.unidad,
                          contenido_cantidad: p.contenido_cantidad,
                          contenido_unidad: p.contenido_unidad,
                          porUnidad: 0,
                          costo: p.precio_costo,
                          real: "",
                          editado: true,
                        },
                      ],
                    }))
                  }
                />
                {it.consumos.length > 0 && costoConocido && cantidad > 0 && (
                  <span className="text-sm text-muted-foreground">
                    Costo estimado {formatCosto(costoTotal / cantidad)} por{" "}
                    {it.unidad ? UNIDAD_LABEL[it.unidad] : "und"}
                  </span>
                )}
                {it.consumos.length === 0 && (
                  <span className="text-xs text-muted-foreground">
                    Sin insumos: solo se sumará el stock del producto.
                  </span>
                )}
              </div>
            </section>
          )
        })}

        {items.length === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
            <PlusIcon className="size-5" aria-hidden />
            Busca el producto a producir. Si tiene receta, se proponen los insumos.
          </div>
        )}
      </div>

      <SheetFooter className="border-t sm:flex-row sm:justify-between">
        {produccion ? (
          <Button variant="ghost" className="text-destructive" onClick={() => setAnulando(true)} disabled={ocupado}>
            Descartar borrador
          </Button>
        ) : (
          <span />
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" onClick={() => void guardarBorrador()} disabled={ocupado || lineasInvalidas}>
            {guardar.isPending && !completar.isPending ? "Guardando…" : "Guardar borrador"}
          </Button>
          <Button
            onClick={() => (validar() ? setConfirmando(true) : undefined)}
            disabled={ocupado || lineasInvalidas || items.length === 0}
          >
            {completar.isPending ? "Completando…" : "Completar producción"}
          </Button>
        </div>
      </SheetFooter>

      <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Completar la producción?</AlertDialogTitle>
            <AlertDialogDescription>
              Se moverá el stock de la sucursal. Luego ya no se podrá editar (solo anular).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="mb-1 font-medium text-emerald-700 dark:text-emerald-400">Entra al stock</p>
              <ul className="flex flex-col gap-0.5">
                {items.map((it) => (
                  <li key={it.productoId}>
                    + {formatQuantity(Number(it.cantidad))} {it.unidad ? UNIDAD_LABEL[it.unidad] : ""} {it.nombre}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-1 font-medium text-destructive">Se descuenta</p>
              {totalInsumos.size === 0 ? (
                <p className="text-muted-foreground">Ningún insumo.</p>
              ) : (
                <ul className="flex flex-col gap-0.5">
                  {[...totalInsumos.values()]
                    .filter((i) => i.cantidad > 0)
                    .map((i) => (
                      <li key={i.nombre}>
                        − {formatConContenido(i.cantidad, i.insumo)} {i.nombre}
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Revisar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void completarOrden()}>Completar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {produccion && (
        <AnularProduccionDialog
          produccion={anulando ? produccion : null}
          onOpenChange={(open) => !open && setAnulando(false)}
          onAnulada={onDone}
        />
      )}
    </>
  )
}

/** Stock del insumo en la sucursal y cuánto quedaría después de la orden. */
function StockInsumo({ info }: { info: { stock: number; queda: number; insumo: ConContenido } | null }) {
  if (!info) return <span className="text-muted-foreground">—</span>
  return (
    <>
      <span className="text-muted-foreground">{formatConContenido(info.stock, info.insumo, "stock")}</span>
      <span className={cn("block", info.queda < 0 ? "font-medium text-destructive" : "text-muted-foreground")}>
        {info.queda < 0
          ? `faltan ${formatConContenido(-info.queda, info.insumo)}`
          : `quedarán ${formatConContenido(info.queda, info.insumo, "stock")}`}
      </span>
    </>
  )
}

// ---------------------------------------------------------------------------------------------

/** Orden completada o anulada: solo lectura (la completada se puede anular). */
function OrdenDetalle({ produccion: p }: { produccion: Produccion }) {
  const [anulando, setAnulando] = useState<Produccion | null>(null)

  return (
    <>
      <SheetHeader>
        <SheetTitle className="flex items-center gap-2">
          Producción #{p.id}
          <EstadoProduccionBadge estado={p.estado} />
        </SheetTitle>
        <SheetDescription>
          {p.sucursal?.nombre} · {formatFecha(p.fecha_produccion)} · turno {TURNO_LABEL[p.turno].toLowerCase()}
        </SheetDescription>
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 pb-4">
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Registrada por</dt>
            <dd className="mt-0.5 font-medium">
              {p.registrada_por ?? "—"}
              <span className="block text-xs font-normal text-muted-foreground">{formatDateTime(p.creada_en)}</span>
            </dd>
          </div>
          {p.completada_en && (
            <div>
              <dt className="text-xs text-muted-foreground">Completada por</dt>
              <dd className="mt-0.5 font-medium">
                {p.completada_por ?? "—"}
                <span className="block text-xs font-normal text-muted-foreground">
                  {formatDateTime(p.completada_en)}
                </span>
              </dd>
            </div>
          )}
        </dl>

        {p.estado === "anulada" && (
          <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            Anulada por {p.anulada_por} el {formatDateTime(p.anulada_en)}: {p.motivo_anulacion}
          </p>
        )}
        {p.observaciones && <p className="rounded-lg bg-muted p-3 text-sm">Nota: {p.observaciones}</p>}

        {p.detalles?.map((d) => (
          <section key={d.id} className="flex flex-col gap-2 rounded-lg border p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-medium">
                {formatQuantity(d.cantidad_producida)} {d.unidad ? UNIDAD_LABEL[d.unidad] : ""} · {d.producto}
              </p>
              <p className="text-sm text-muted-foreground">
                {d.receta ?? "Sin receta"} · costo{" "}
                {d.costo_unitario !== null ? `${formatCosto(d.costo_unitario)} c/u` : "no calculado"}
              </p>
            </div>
            {d.consumos.length > 0 && (
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Insumo</TableHead>
                      <TableHead className="text-right">Según receta</TableHead>
                      <TableHead className="text-right">Usado</TableHead>
                      <TableHead className="text-right">Diferencia</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {d.consumos.map((c) => {
                      const dif = redondear4(c.cantidad_real - c.cantidad_teorica)
                      // En kg si el insumo tiene contenido (1 saco = 50 kg).
                      const ver = (cantidad: number) => formatConContenido(cantidad, c)
                      return (
                        <TableRow key={c.id}>
                          <TableCell className="whitespace-normal">
                            {c.insumo}
                            {tieneContenido(c) && (
                              <span className="block text-xs text-muted-foreground">{describirContenido(c)}</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground tabular-nums">
                            {c.cantidad_teorica > 0 ? ver(c.cantidad_teorica) : "—"}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{ver(c.cantidad_real)}</TableCell>
                          <TableCell
                            className={cn(
                              "text-right tabular-nums",
                              c.cantidad_teorica > 0 && dif > 0 && "text-destructive",
                              c.cantidad_teorica > 0 && dif < 0 && "text-emerald-700 dark:text-emerald-400"
                            )}
                          >
                            {c.cantidad_teorica > 0 && dif !== 0 ? `${dif > 0 ? "+" : "−"}${ver(Math.abs(dif))}` : "—"}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>
        ))}
      </div>

      {p.estado === "completada" && (
        <SheetFooter className="border-t">
          <Button variant="destructive" onClick={() => setAnulando(p)}>
            Anular producción
          </Button>
        </SheetFooter>
      )}
      <AnularProduccionDialog produccion={anulando} onOpenChange={(open) => !open && setAnulando(null)} />
    </>
  )
}

// ---------------------------------------------------------------------------------------------

interface AnularProduccionDialogProps {
  produccion: Produccion | null
  onOpenChange: (open: boolean) => void
  onAnulada?: () => void
}

function AnularProduccionDialog({ produccion: seleccionada, onOpenChange, onAnulada }: AnularProduccionDialogProps) {
  const produccion = useUltimoNoNulo(seleccionada)
  return (
    <Dialog open={seleccionada !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {produccion && (
          <AnularForm
            key={produccion.id}
            produccion={produccion}
            onDone={(anulada) => {
              onOpenChange(false)
              if (anulada) onAnulada?.()
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function AnularForm({ produccion, onDone }: { produccion: Produccion; onDone: (anulada: boolean) => void }) {
  const [motivo, setMotivo] = useState("")
  const [error, setError] = useState<string | null>(null)
  const anular = useAnularProduccion()
  const completada = produccion.estado === "completada"

  const confirmar = async () => {
    if (motivo.trim().length < 3) {
      setError("Indica el motivo (mínimo 3 caracteres).")
      return
    }
    try {
      await anular.mutateAsync({ id: produccion.id, motivo: motivo.trim() })
      toast.success(completada ? `Producción #${produccion.id} anulada.` : `Borrador #${produccion.id} descartado.`)
      onDone(true)
    } catch (err) {
      setError(getApiErrorMessage(err, "No se pudo anular.", ["motivo", "produccion"]))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{completada ? `Anular producción #${produccion.id}` : `Descartar borrador #${produccion.id}`}</DialogTitle>
        <DialogDescription>
          {completada
            ? "Se retirará del stock lo producido y se devolverán los insumos. No se puede si ya se vendió parte. No se puede deshacer."
            : "La orden quedará anulada. No afecta el stock."}
        </DialogDescription>
      </DialogHeader>
      <Field data-invalid={!!error || undefined}>
        <FieldLabel htmlFor="anular-prod-motivo">Motivo</FieldLabel>
        <Textarea
          id="anular-prod-motivo"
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
        <Button variant="outline" onClick={() => onDone(false)}>
          Volver
        </Button>
        <Button variant="destructive" onClick={() => void confirmar()} disabled={anular.isPending}>
          {anular.isPending ? "Procesando…" : completada ? "Anular producción" : "Descartar"}
        </Button>
      </DialogFooter>
    </>
  )
}
