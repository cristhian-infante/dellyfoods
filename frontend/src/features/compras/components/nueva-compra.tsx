import { useState } from "react"
import axios from "axios"
import { PackagePlusIcon, PlusIcon, ScanBarcodeIcon, SearchIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { CameraScannerDialog } from "@/components/shared/camera-scanner-dialog"
import { OptionsSelect } from "@/components/shared/options-select"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { METODO_PAGO_OPTIONS } from "@/features/caja/constants"
import { useCajaActual } from "@/features/caja/hooks/use-caja"
import type { MetodoPago } from "@/features/caja/types"
import {
  CONDICION_PAGO_LABEL,
  hoyLocal,
  requiereProveedor,
  TASA_IGV,
  TIPO_COMPROBANTE_COMPRA_OPTIONS,
} from "@/features/compras/constants"
import { useRegistrarCompra } from "@/features/compras/hooks/use-compras"
import type { Compra, CondicionPago, TipoComprobanteCompra } from "@/features/compras/types"
import { productosService } from "@/features/productos/api/productos-service"
import { UNIDAD_LABEL } from "@/features/productos/constants"
import { useProductos } from "@/features/productos/hooks/use-productos"
import type { Producto } from "@/features/productos/types"
import { ProveedorFormDialog } from "@/features/proveedores/components/proveedor-form-dialog"
import { useProveedoresActivos } from "@/features/proveedores/hooks/use-proveedores"
import { redondear } from "@/features/ventas/constants"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useLectorCodigoBarras } from "@/hooks/use-lector-codigo-barras"
import { formatMoney } from "@/lib/format"
import type { ApiErrorPayload } from "@/lib/http"
import { getApiErrorMessage } from "@/lib/http"
import { cn } from "@/lib/utils"

interface Linea {
  producto: Producto
  /** Textos de los inputs (permiten decimales a medio escribir). */
  cantidad: string
  costo: string
}

interface NuevaCompraProps {
  /** Sucursal donde entra la mercadería (la del usuario o la elegida por el gerente). */
  sucursalId?: number
  /** Solo el gerente la envía a la API. */
  sucursalParam?: number
  onRegistrada: (compra: Compra) => void
}

/**
 * Registro de compra: proveedor y comprobante, productos con cantidad y costo (con IGV),
 * y cómo se pagó. Al guardar suma el stock y actualiza el costo de cada producto.
 */
export function NuevaCompra({ sucursalId, sucursalParam, onRegistrada }: NuevaCompraProps) {
  const registrar = useRegistrarCompra()
  const proveedores = useProveedoresActivos()
  const caja = useCajaActual(sucursalParam, sucursalId !== undefined)

  const [proveedorId, setProveedorId] = useState("")
  const [nuevoProveedor, setNuevoProveedor] = useState(false)
  const [tipo, setTipo] = useState<TipoComprobanteCompra>("factura")
  const [serie, setSerie] = useState("")
  const [numero, setNumero] = useState("")
  const [fecha, setFecha] = useState(hoyLocal())
  const [condicion, setCondicion] = useState<CondicionPago>("contado")
  const [metodo, setMetodo] = useState<MetodoPago>("efectivo")
  const [desdeCaja, setDesdeCaja] = useState(true)
  const [vencimiento, setVencimiento] = useState("")
  const [observaciones, setObservaciones] = useState("")
  const [lineas, setLineas] = useState<Linea[]>([])
  const [errores, setErrores] = useState<Record<string, string>>({})

  // --- Productos ---------------------------------------------------------------
  const [busqueda, setBusqueda] = useState("")
  const q = useDebouncedValue(busqueda.trim(), 250)
  const resultados = useProductos({ q: q || undefined, estado: "activos", sucursal_id: sucursalId, per_page: 8 })
  const [camaraOpen, setCamaraOpen] = useState(false)

  const agregar = (producto: Producto) => {
    setLineas((prev) => {
      if (prev.some((l) => l.producto.id === producto.id)) {
        return prev.map((l) =>
          l.producto.id === producto.id ? { ...l, cantidad: String(redondear((Number(l.cantidad) || 0) + 1)) } : l
        )
      }
      return [...prev, { producto, cantidad: "1", costo: producto.precio_costo ? String(producto.precio_costo) : "" }]
    })
    setErrores((e) => ({ ...e, items: "" }))
  }

  const agregarPorCodigo = async (codigo: string): Promise<boolean> => {
    try {
      const producto = await productosService.porCodigo(codigo, sucursalId)
      agregar(producto)
      toast.success(`+1 ${producto.nombre}`, { duration: 1500 })
      return true
    } catch (err) {
      toast.error(
        axios.isAxiosError(err) && err.response?.status === 404
          ? `No hay un producto con el código ${codigo}.`
          : getApiErrorMessage(err, "No se pudo buscar el código.")
      )
      return false
    }
  }

  // Pistola USB/Bluetooth (con el foco fuera de los campos de texto).
  useLectorCodigoBarras((codigo) => void agregarPorCodigo(codigo))

  /** Enter en el buscador: el único resultado, o el texto como código exacto. */
  const buscarConEnter = async () => {
    const texto = busqueda.trim()
    if (!texto) return
    const lista = resultados.isPlaceholderData ? [] : (resultados.data?.data ?? [])
    if (lista.length === 1 && q === texto) {
      agregar(lista[0])
      setBusqueda("")
    } else if (await agregarPorCodigo(texto)) {
      setBusqueda("")
    }
  }

  const actualizar = (id: number, cambios: Partial<Pick<Linea, "cantidad" | "costo">>) =>
    setLineas((prev) => prev.map((l) => (l.producto.id === id ? { ...l, ...cambios } : l)))
  const quitar = (id: number) => setLineas((prev) => prev.filter((l) => l.producto.id !== id))

  // --- Totales (mismo cálculo que CompraService) -----------------------------------
  const subtotalLinea = (l: Linea) => redondear((Number(l.cantidad) || 0) * (Number(l.costo) || 0))
  const total = redondear(lineas.reduce((s, l) => s + subtotalLinea(l), 0))
  const igv =
    tipo === "factura"
      ? redondear(
          lineas
            .filter((l) => l.producto.afectacion_igv === "gravado")
            .reduce((s, l) => s + subtotalLinea(l) - subtotalLinea(l) / (1 + TASA_IGV), 0)
        )
      : 0
  const lineaInvalida = lineas.some((l) => !(Number(l.cantidad) > 0) || l.costo === "" || !(Number(l.costo) >= 0))

  const efectivoEnCaja = caja.data?.resumen?.efectivo?.saldo
  const hayCaja = Boolean(caja.data)
  const usaCaja = condicion === "contado" && metodo === "efectivo" && desdeCaja
  const cajaInsuficiente = usaCaja && (!hayCaja || (efectivoEnCaja ?? 0) < total)

  // --- Guardar -----------------------------------------------------------------
  const validar = (): boolean => {
    const e: Record<string, string> = {}
    if (requiereProveedor(tipo) && !proveedorId) e.proveedor_id = "Elige el proveedor."
    if (requiereProveedor(tipo) && !numero.trim()) e.numero_comprobante = "Ingresa el número del comprobante."
    if (lineas.length === 0) e.items = "Agrega al menos un producto."
    if (condicion === "credito" && vencimiento && vencimiento < fecha) {
      e.fecha_vencimiento = "El vencimiento no puede ser antes de la compra."
    }
    setErrores(e)
    return Object.keys(e).length === 0 && !lineaInvalida
  }

  const limpiar = () => {
    setProveedorId("")
    setSerie("")
    setNumero("")
    setFecha(hoyLocal())
    setVencimiento("")
    setObservaciones("")
    setLineas([])
    setErrores({})
  }

  const guardar = async () => {
    if (!validar()) return
    try {
      const compra = await registrar.mutateAsync({
        sucursal_id: sucursalParam,
        proveedor_id: proveedorId ? Number(proveedorId) : null,
        tipo_comprobante: tipo,
        serie_comprobante: tipo === "sin_comprobante" ? null : serie.trim() || null,
        numero_comprobante: tipo === "sin_comprobante" ? null : numero.trim() || null,
        condicion_pago: condicion,
        metodo_pago: condicion === "contado" ? metodo : null,
        pagado_desde_caja: usaCaja,
        fecha_compra: fecha,
        fecha_vencimiento: condicion === "credito" ? vencimiento || null : null,
        observaciones: observaciones.trim() || null,
        items: lineas.map((l) => ({
          producto_id: l.producto.id,
          cantidad: Number(l.cantidad),
          costo_unitario: Number(l.costo),
        })),
      })
      toast.success(`Compra ${compra.documento} registrada por ${formatMoney(compra.total)}.`, {
        description: "El stock y el costo de los productos se actualizaron.",
      })
      limpiar()
      onRegistrada(compra)
    } catch (err) {
      const apiErrors =
        axios.isAxiosError<ApiErrorPayload>(err) && err.response?.status === 422 ? err.response.data?.errors : null
      if (apiErrors) setErrores(Object.fromEntries(Object.entries(apiErrors).map(([k, v]) => [k, v[0]])))
      toast.error(
        getApiErrorMessage(err, "No se pudo registrar la compra.", ["caja", "pagado_desde_caja", "items", "sucursal_id"])
      )
    }
  }

  const proveedorOptions = (proveedores.data ?? []).map((p) => ({
    value: String(p.id),
    label: p.numero_documento ? `${p.nombre} · ${p.numero_documento}` : p.nombre,
  }))
  const error = (campo: string) =>
    errores[campo] ? <p className="text-sm text-destructive">{errores[campo]}</p> : null
  // Mientras llega la búsqueda actual no se muestran los resultados de la anterior.
  const buscando = q !== busqueda.trim() || resultados.isPlaceholderData
  const listaResultados = buscando ? [] : (resultados.data?.data ?? [])

  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-[1fr_22rem]">
      <div className="flex min-w-0 flex-col gap-4">
        {/* Comprobante */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Comprobante del proveedor</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="compra-proveedor">
                Proveedor{requiereProveedor(tipo) ? "" : " (opcional)"}
              </FieldLabel>
              <div className="flex gap-2">
                <OptionsSelect
                  id="compra-proveedor"
                  className="min-w-0 flex-1"
                  value={proveedorId}
                  onValueChange={setProveedorId}
                  options={proveedorOptions}
                  placeholder={proveedores.isPending ? "Cargando…" : "Elegir proveedor"}
                  invalid={!!errores.proveedor_id}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Nuevo proveedor"
                  title="Nuevo proveedor"
                  onClick={() => setNuevoProveedor(true)}
                >
                  <PlusIcon />
                </Button>
              </div>
              {error("proveedor_id")}
            </Field>
            <Field>
              <FieldLabel htmlFor="compra-tipo">Comprobante</FieldLabel>
              <OptionsSelect
                id="compra-tipo"
                value={tipo}
                onValueChange={(v) => setTipo((v || "factura") as TipoComprobanteCompra)}
                options={TIPO_COMPROBANTE_COMPRA_OPTIONS}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="compra-fecha">Fecha de compra</FieldLabel>
              <Input id="compra-fecha" type="date" value={fecha} max={hoyLocal()} onChange={(e) => setFecha(e.target.value)} />
              {error("fecha_compra")}
            </Field>
            {tipo !== "sin_comprobante" && (
              <>
                <Field>
                  <FieldLabel htmlFor="compra-serie">Serie</FieldLabel>
                  <Input
                    id="compra-serie"
                    value={serie}
                    maxLength={10}
                    placeholder="F001"
                    className="uppercase"
                    onChange={(e) => setSerie(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="compra-numero">Número{requiereProveedor(tipo) ? "" : " (opcional)"}</FieldLabel>
                  <Input
                    id="compra-numero"
                    value={numero}
                    maxLength={20}
                    placeholder="000123"
                    aria-invalid={!!errores.numero_comprobante || undefined}
                    onChange={(e) => setNumero(e.target.value)}
                  />
                  {error("numero_comprobante")}
                </Field>
              </>
            )}
          </CardContent>
        </Card>

        {/* Productos (overflow visible: la lista de resultados flota sobre la tarjeta) */}
        <Card className="overflow-visible">
          <CardHeader>
            <CardTitle className="text-base">Productos</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="relative">
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        void buscarConEnter()
                      }
                      if (e.key === "Escape") setBusqueda("")
                    }}
                    placeholder="Buscar producto o insumo por nombre, SKU o código de barras"
                    className="pl-8"
                    aria-label="Buscar producto"
                  />
                </div>
                <Button type="button" variant="outline" onClick={() => setCamaraOpen(true)}>
                  <ScanBarcodeIcon /> Escanear
                </Button>
              </div>
              {busqueda.trim() !== "" && (
                <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-lg border bg-popover p-1 shadow-md">
                  {listaResultados.length === 0 ? (
                    <p className="px-3 py-2 text-sm text-muted-foreground">
                      {buscando || resultados.isFetching ? "Buscando…" : "Sin resultados."}
                    </p>
                  ) : (
                    listaResultados.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-accent"
                        onClick={() => {
                          agregar(p)
                          setBusqueda("")
                        }}
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{p.nombre}</span>
                          <span className="text-xs text-muted-foreground">
                            {p.sku} · stock {p.stock ?? 0} {UNIDAD_LABEL[p.unidad]}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          último costo {formatMoney(p.precio_costo)}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {lineas.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
                <PackagePlusIcon className="size-6" aria-hidden />
                Busca o escanea los productos que llegaron.
                {error("items")}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Producto</TableHead>
                      <TableHead className="w-32">Cantidad</TableHead>
                      <TableHead className="w-36">Costo unit. (con IGV)</TableHead>
                      <TableHead className="text-right">Subtotal</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lineas.map((l, i) => (
                      <TableRow key={l.producto.id}>
                        <TableCell>
                          <div className="font-medium">{l.producto.nombre}</div>
                          <div className="text-xs text-muted-foreground">
                            {l.producto.sku}
                            {l.producto.afectacion_igv !== "gravado" && " · sin IGV"}
                          </div>
                          {errores[`items.${i}.producto_id`] && (
                            <p className="text-xs text-destructive">{errores[`items.${i}.producto_id`]}</p>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Input
                              value={l.cantidad}
                              inputMode="decimal"
                              className={cn("h-8 w-20", !(Number(l.cantidad) > 0) && "border-destructive")}
                              aria-label={`Cantidad de ${l.producto.nombre}`}
                              onChange={(e) => actualizar(l.producto.id, { cantidad: e.target.value })}
                            />
                            <span className="text-xs text-muted-foreground">{UNIDAD_LABEL[l.producto.unidad]}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Input
                            value={l.costo}
                            inputMode="decimal"
                            placeholder="0.00"
                            className={cn("h-8 w-28", (l.costo === "" || !(Number(l.costo) >= 0)) && "border-destructive")}
                            aria-label={`Costo de ${l.producto.nombre}`}
                            onChange={(e) => actualizar(l.producto.id, { costo: e.target.value })}
                          />
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(subtotalLinea(l))}</TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Quitar ${l.producto.nombre}`}
                            onClick={() => quitar(l.producto.id)}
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
          </CardContent>
        </Card>
      </div>

      {/* Pago y totales */}
      <Card className="h-fit xl:sticky xl:top-4">
        <CardHeader>
          <CardTitle className="text-base">Pago</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            {(["contado", "credito"] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={condicion === c}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  condicion === c ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
                onClick={() => setCondicion(c)}
              >
                {CONDICION_PAGO_LABEL[c]}
              </button>
            ))}
          </div>

          {condicion === "contado" ? (
            <>
              <Field>
                <FieldLabel htmlFor="compra-metodo">Se pagó con</FieldLabel>
                <OptionsSelect
                  id="compra-metodo"
                  value={metodo}
                  onValueChange={(v) => setMetodo((v || "efectivo") as MetodoPago)}
                  options={METODO_PAGO_OPTIONS}
                />
              </Field>
              {metodo === "efectivo" && (
                <div className="flex items-start justify-between gap-3 rounded-lg border p-3">
                  <div className="flex flex-col gap-0.5">
                    <label htmlFor="compra-desde-caja" className="text-sm font-medium">
                      Dinero de la caja
                    </label>
                    <p className="text-xs text-muted-foreground">
                      {hayCaja
                        ? `Sale de la caja abierta (hay ${formatMoney(efectivoEnCaja)} en efectivo).`
                        : "No hay caja abierta en esta sucursal."}
                    </p>
                    {cajaInsuficiente && (
                      <p className="text-xs text-destructive">
                        {hayCaja ? "No alcanza el efectivo de la caja." : "Abre la caja o desmarca esta opción."}
                      </p>
                    )}
                    {error("pagado_desde_caja")}
                    {error("caja")}
                  </div>
                  <Switch id="compra-desde-caja" checked={desdeCaja} onCheckedChange={setDesdeCaja} />
                </div>
              )}
            </>
          ) : (
            <Field>
              <FieldLabel htmlFor="compra-vencimiento">Vence el (opcional)</FieldLabel>
              <Input
                id="compra-vencimiento"
                type="date"
                value={vencimiento}
                min={fecha}
                onChange={(e) => setVencimiento(e.target.value)}
              />
              <FieldDescription>Quedará en “Por pagar” hasta que la marques como pagada.</FieldDescription>
              {error("fecha_vencimiento")}
            </Field>
          )}

          <Field>
            <FieldLabel htmlFor="compra-observaciones">Observaciones</FieldLabel>
            <Textarea
              id="compra-observaciones"
              rows={2}
              maxLength={500}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
            />
          </Field>

          <div className="flex flex-col gap-1 border-t pt-3 text-sm">
            {tipo === "factura" && (
              <>
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatMoney(redondear(total - igv))}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>IGV (18%)</span>
                  <span className="tabular-nums">{formatMoney(igv)}</span>
                </div>
              </>
            )}
            <div className="flex justify-between text-lg font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{formatMoney(total)}</span>
            </div>
          </div>

          {error("sucursal_id")}
          <Button
            size="lg"
            disabled={registrar.isPending || lineas.length === 0 || lineaInvalida || cajaInsuficiente}
            onClick={() => void guardar()}
          >
            {registrar.isPending ? "Registrando…" : "Registrar compra"}
          </Button>
          {lineas.length > 0 && (
            <Button variant="ghost" size="sm" onClick={limpiar} disabled={registrar.isPending}>
              Limpiar
            </Button>
          )}
        </CardContent>
      </Card>

      <ProveedorFormDialog
        open={nuevoProveedor}
        onOpenChange={setNuevoProveedor}
        proveedor={null}
        onSaved={(p) => {
          setProveedorId(String(p.id))
          setErrores((e) => ({ ...e, proveedor_id: "" }))
        }}
      />
      <CameraScannerDialog
        open={camaraOpen}
        onOpenChange={setCamaraOpen}
        continuo
        title="Escanear productos de la compra"
        onDetected={(codigo) => void agregarPorCodigo(codigo)}
      />
    </div>
  )
}
