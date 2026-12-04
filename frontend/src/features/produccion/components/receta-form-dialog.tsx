import { useState } from "react"
import axios from "axios"
import { Trash2Icon, XIcon } from "lucide-react"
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { ProductoBuscador } from "@/features/produccion/components/producto-buscador"
import { useGuardarReceta } from "@/features/produccion/hooks/use-produccion"
import type { Receta } from "@/features/produccion/types"
import { UNIDAD_LABEL } from "@/features/productos/constants"
import {
  aContenido,
  type ConContenido,
  deContenido,
  describirContenido,
  tieneContenido,
  unidadDeTrabajo,
} from "@/features/productos/contenido"
import type { UnidadMedida } from "@/features/productos/types"
import { useUltimoNoNulo } from "@/hooks/use-ultimo-no-nulo"
import { formatCosto, formatMoney } from "@/lib/format"
import type { ApiErrorPayload } from "@/lib/http"
import { getApiErrorMessage } from "@/lib/http"
import { cn } from "@/lib/utils"

interface RecetaFormDialogProps {
  /** null = cerrado; "nueva" = crear; Receta = editar. */
  receta: Receta | "nueva" | null
  onOpenChange: (open: boolean) => void
}

export function RecetaFormDialog({ receta: seleccionada, onOpenChange }: RecetaFormDialogProps) {
  const receta = useUltimoNoNulo(seleccionada)
  return (
    <Dialog open={seleccionada !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        {receta && (
          <RecetaForm
            key={receta === "nueva" ? "nueva" : receta.id}
            receta={receta === "nueva" ? null : receta}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

interface ProductoElegido {
  id: number
  nombre: string
  unidad: UnidadMedida
}

interface LineaInsumo extends ConContenido {
  id: number
  nombre: string
  /** Costo por unidad del insumo (por saco). */
  costo: number
  /** Texto del input, en la unidad de trabajo (kg si el insumo tiene contenido). */
  cantidad: string
}

/** Cantidad de la línea en la unidad del insumo (lo que guarda la API). */
const cantidadBase = (i: LineaInsumo) => deContenido(Number(i.cantidad) || 0, i)

function RecetaForm({ receta, onDone }: { receta: Receta | null; onDone: () => void }) {
  const guardar = useGuardarReceta()
  const [producto, setProducto] = useState<ProductoElegido | null>(
    receta?.producto ? { id: receta.producto.id, nombre: receta.producto.nombre, unidad: receta.producto.unidad } : null
  )
  const [nombre, setNombre] = useState(receta?.nombre ?? "")
  const [rendimiento, setRendimiento] = useState(receta ? String(receta.cantidad_rendimiento) : "")
  const [descripcion, setDescripcion] = useState(receta?.descripcion ?? "")
  const [insumos, setInsumos] = useState<LineaInsumo[]>(
    (receta?.insumos ?? []).map((i) => ({
      id: i.insumo_producto_id,
      nombre: i.insumo ?? `#${i.insumo_producto_id}`,
      unidad: i.unidad,
      contenido_cantidad: i.contenido_cantidad,
      contenido_unidad: i.contenido_unidad,
      costo: i.costo_unitario ?? 0,
      cantidad: String(aContenido(i.cantidad, i)),
    }))
  )
  const [errores, setErrores] = useState<Record<string, string>>({})

  const rinde = Number(rendimiento)
  const costoTotal = insumos.reduce((s, i) => s + cantidadBase(i) * i.costo, 0)
  const costoUnitario = rinde > 0 ? costoTotal / rinde : 0
  const lineaInvalida = insumos.some((i) => !(Number(i.cantidad) > 0))

  const enviar = async () => {
    const e: Record<string, string> = {}
    if (!producto) e.producto_id = "Elige el producto que se produce."
    if (!nombre.trim()) e.nombre = "Ponle un nombre a la receta."
    if (!(rinde > 0)) e.cantidad_rendimiento = "Indica cuántas unidades salen."
    if (insumos.length === 0) e.insumos = "Agrega al menos un insumo."
    setErrores(e)
    if (Object.keys(e).length || lineaInvalida || !producto) return

    try {
      await guardar.mutateAsync({
        id: receta?.id,
        payload: {
          producto_id: producto.id,
          nombre: nombre.trim(),
          descripcion: descripcion.trim() || null,
          cantidad_rendimiento: rinde,
          insumos: insumos.map((i) => ({ insumo_producto_id: i.id, cantidad: cantidadBase(i) })),
        },
      })
      toast.success(receta ? "Receta actualizada." : "Receta creada.")
      onDone()
    } catch (err) {
      const apiErrors =
        axios.isAxiosError<ApiErrorPayload>(err) && err.response?.status === 422 ? err.response.data?.errors : null
      if (apiErrors) setErrores(Object.fromEntries(Object.entries(apiErrors).map(([k, v]) => [k, v[0]])))
      toast.error(getApiErrorMessage(err, "No se pudo guardar la receta."))
    }
  }

  const error = (campo: string) =>
    errores[campo] ? <p className="text-sm text-destructive">{errores[campo]}</p> : null

  return (
    <>
      <DialogHeader>
        <DialogTitle>{receta ? "Editar receta" : "Nueva receta"}</DialogTitle>
        <DialogDescription>
          Insumos que se usan para obtener el rendimiento indicado. Si el insumo tiene contenido (ej. 1 saco = 50 kg),
          la cantidad va en kg; si no, en la unidad del insumo.
        </DialogDescription>
      </DialogHeader>

      <div className="flex max-h-[65vh] flex-col gap-4 overflow-y-auto px-0.5 pb-1">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2">
            <FieldLabel>Producto que se produce</FieldLabel>
            {producto ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                <span className="font-medium">{producto.nombre}</span>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Cambiar producto"
                  onClick={() => setProducto(null)}
                >
                  <XIcon />
                </Button>
              </div>
            ) : (
              <ProductoBuscador
                soloTerminados
                placeholder="Buscar producto terminado"
                onSelect={(p) => {
                  setProducto({ id: p.id, nombre: p.nombre, unidad: p.unidad })
                  if (!nombre.trim()) setNombre(p.nombre)
                  setErrores((x) => ({ ...x, producto_id: "" }))
                }}
              />
            )}
            {error("producto_id")}
          </Field>
          <Field>
            <FieldLabel htmlFor="receta-nombre">Nombre</FieldLabel>
            <Input id="receta-nombre" value={nombre} maxLength={100} onChange={(e) => setNombre(e.target.value)} />
            {error("nombre")}
          </Field>
          <Field>
            <FieldLabel htmlFor="receta-rendimiento">Rinde</FieldLabel>
            <div className="flex items-center gap-2">
              <Input
                id="receta-rendimiento"
                inputMode="decimal"
                value={rendimiento}
                placeholder="Ej. 1500"
                onChange={(e) => setRendimiento(e.target.value)}
              />
              <span className="shrink-0 text-sm text-muted-foreground">
                {producto ? UNIDAD_LABEL[producto.unidad] : "unidades"}
              </span>
            </div>
            {error("cantidad_rendimiento")}
          </Field>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Insumos</span>
          <ProductoBuscador
            placeholder="Agregar insumo"
            excluir={[...insumos.map((i) => i.id), ...(producto ? [producto.id] : [])]}
            onSelect={(p) => {
              setInsumos((prev) => [
                ...prev,
                {
                  id: p.id,
                  nombre: p.nombre,
                  unidad: p.unidad,
                  contenido_cantidad: p.contenido_cantidad,
                  contenido_unidad: p.contenido_unidad,
                  costo: p.precio_costo,
                  cantidad: "",
                },
              ])
              setErrores((x) => ({ ...x, insumos: "" }))
            }}
          />
          {error("insumos")}
          {insumos.length > 0 && (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Insumo</TableHead>
                    <TableHead className="w-40">Cantidad</TableHead>
                    <TableHead className="text-right">Costo</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {insumos.map((i, idx) => (
                    <TableRow key={i.id}>
                      <TableCell className="whitespace-normal">
                        {i.nombre}
                        <span className="block text-xs text-muted-foreground">
                          {formatCosto(i.costo)} / {i.unidad ? UNIDAD_LABEL[i.unidad] : "und"}
                          {tieneContenido(i) &&
                            ` · ${describirContenido(i)} (${formatCosto(i.costo / i.contenido_cantidad)} / ${unidadDeTrabajo(i)})`}
                        </span>
                        {errores[`insumos.${idx}.insumo_producto_id`] && (
                          <p className="text-xs text-destructive">{errores[`insumos.${idx}.insumo_producto_id`]}</p>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Input
                            value={i.cantidad}
                            inputMode="decimal"
                            placeholder="0"
                            aria-label={`Cantidad de ${i.nombre}`}
                            className={cn("h-8 w-24", !(Number(i.cantidad) > 0) && "border-destructive")}
                            onChange={(e) =>
                              setInsumos((prev) =>
                                prev.map((x) => (x.id === i.id ? { ...x, cantidad: e.target.value } : x))
                              )
                            }
                          />
                          <span className="text-xs text-muted-foreground">{unidadDeTrabajo(i)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(cantidadBase(i) * i.costo)}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Quitar ${i.nombre}`}
                          onClick={() => setInsumos((prev) => prev.filter((x) => x.id !== i.id))}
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
          {insumos.length > 0 && rinde > 0 && (
            <p className="text-right text-sm text-muted-foreground">
              Costo de insumos {formatMoney(costoTotal)} · <strong>{formatCosto(costoUnitario)}</strong> por{" "}
              {producto ? UNIDAD_LABEL[producto.unidad] : "unidad"} (con costos actuales)
            </p>
          )}
        </div>

        <Field>
          <FieldLabel htmlFor="receta-descripcion">Preparación / notas (opcional)</FieldLabel>
          <Textarea
            id="receta-descripcion"
            rows={2}
            maxLength={500}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
          />
          <FieldDescription>Cambiar la receta no altera las producciones ya registradas.</FieldDescription>
        </Field>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button onClick={() => void enviar()} disabled={guardar.isPending || lineaInvalida}>
          {guardar.isPending ? "Guardando…" : "Guardar receta"}
        </Button>
      </DialogFooter>
    </>
  )
}
