import { useState } from "react"
import axios from "axios"
import { MinusIcon, PlusIcon, ScanBarcodeIcon, SearchIcon, SendIcon, ShoppingCartIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { CameraScannerDialog } from "@/components/shared/camera-scanner-dialog"
import { DataPagination } from "@/components/shared/data-pagination"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { productosService } from "@/features/productos/api/productos-service"
import { UNIDAD_LABEL } from "@/features/productos/constants"
import { useProductos } from "@/features/productos/hooks/use-productos"
import type { Producto } from "@/features/productos/types"
import { redondear } from "@/features/ventas/constants"
import { useCrearPedido } from "@/features/ventas/hooks/use-ventas"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useLectorCodigoBarras } from "@/hooks/use-lector-codigo-barras"
import { formatMoney, formatQuantity } from "@/lib/format"
import { getApiErrorMessage } from "@/lib/http"
import { cn } from "@/lib/utils"

interface LineaCarrito {
  producto: Producto
  /** Texto del input: permite decimales para productos por kg. */
  cantidad: string
}

/** Lo que aún se puede pedir: el stock menos lo que ya está en pedidos por cobrar. */
const disponibleDe = (p: Producto) => p.stock_disponible ?? p.stock ?? 0

/** Punto de venta del vendedor: arma el pedido y lo envía a caja (no descuenta stock, pero lo reserva). */
export function NuevoPedido({ sucursalId }: { sucursalId?: number }) {
  const [busqueda, setBusqueda] = useState("")
  const [page, setPage] = useState(1)
  const q = useDebouncedValue(busqueda.trim(), 250)
  const productos = useProductos({
    q: q || undefined,
    estado: "activos",
    vendible: true,
    sucursal_id: sucursalId,
    page,
    per_page: 24,
  })

  const [carrito, setCarrito] = useState<LineaCarrito[]>([])
  const [observaciones, setObservaciones] = useState("")
  const crear = useCrearPedido()

  const cantidadDe = (linea: LineaCarrito) => Number(linea.cantidad) || 0
  const total = redondear(carrito.reduce((sum, l) => sum + cantidadDe(l) * l.producto.precio_venta, 0))
  const lineaInvalida = carrito.some((l) => cantidadDe(l) <= 0 || cantidadDe(l) > disponibleDe(l.producto))

  const [camaraOpen, setCamaraOpen] = useState(false)

  /** Suma una unidad; devuelve `false` si no hay stock suficiente. */
  const agregar = (producto: Producto): boolean => {
    const enCarrito = carrito.find((l) => l.producto.id === producto.id)
    const disponible = disponibleDe(producto)
    const reservado = producto.stock_reservado ?? 0
    if ((enCarrito ? cantidadDe(enCarrito) : 0) + 1 > disponible) {
      toast.warning(
        disponible <= 0
          ? reservado > 0
            ? `${producto.nombre}: todo el stock ya está en pedidos por cobrar.`
            : `${producto.nombre} no tiene stock.`
          : `Solo hay ${formatQuantity(disponible)} disponible(s) de ${producto.nombre}.`
      )
      return false
    }
    setCarrito((actual) =>
      actual.some((l) => l.producto.id === producto.id)
        ? actual.map((l) =>
            // Se refresca el producto: trae el stock más reciente.
            l.producto.id === producto.id ? { producto, cantidad: String(cantidadDe(l) + 1) } : l
          )
        : [...actual, { producto, cantidad: "1" }]
    )
    return true
  }

  /** Código leído por la pistola, la cámara o escrito en el buscador + Enter. */
  const agregarPorCodigo = async (codigo: string): Promise<boolean> => {
    try {
      const producto = await productosService.porCodigo(codigo, sucursalId)
      if (producto.tipo === "insumo") {
        toast.error(`${producto.nombre} es un insumo y no se vende.`)
        return false
      }
      if (agregar(producto)) toast.success(`+1 ${producto.nombre}`, { duration: 1500 })
      return true
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        toast.error(`No hay un producto con el código ${codigo}.`)
      } else {
        toast.error(getApiErrorMessage(err, "No se pudo buscar el código."))
      }
      return false
    }
  }

  // Pistola USB/Bluetooth o app de celular en modo teclado (con el foco fuera del buscador).
  useLectorCodigoBarras((codigo) => void agregarPorCodigo(codigo))

  /** Enter en el buscador: primero como código exacto; si no, el único resultado de la búsqueda. */
  const buscarConEnter = async () => {
    const texto = busqueda.trim()
    if (!texto) return
    try {
      const producto = await productosService.porCodigo(texto, sucursalId)
      if (producto.tipo !== "insumo" && agregar(producto)) {
        toast.success(`+1 ${producto.nombre}`, { duration: 1500 })
        setBusqueda("")
        setPage(1)
      }
    } catch {
      const resultados = productos.data?.data ?? []
      if (resultados.length === 1 && q === texto) {
        if (agregar(resultados[0])) {
          setBusqueda("")
          setPage(1)
        }
      }
    }
  }

  const cambiarCantidad = (id: number, cantidad: string) =>
    setCarrito((actual) => actual.map((l) => (l.producto.id === id ? { ...l, cantidad } : l)))

  const quitar = (id: number) => setCarrito((actual) => actual.filter((l) => l.producto.id !== id))

  const enviar = async () => {
    try {
      const venta = await crear.mutateAsync({
        sucursal_id: sucursalId,
        items: carrito.map((l) => ({ producto_id: l.producto.id, cantidad: cantidadDe(l) })),
        observaciones: observaciones.trim() || null,
      })
      toast.success(`Pedido #${venta.id} enviado a caja por ${formatMoney(venta.total)}.`)
      setCarrito([])
      setObservaciones("")
    } catch (err) {
      toast.error(getApiErrorMessage(err, "No se pudo enviar el pedido.", ["items", "sucursal_id"]))
    }
  }

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      {/* Catálogo */}
      <section className="flex min-w-0 flex-col gap-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value)
                setPage(1)
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  void buscarConEnter()
                }
              }}
              placeholder="Buscar o escanear (nombre, SKU o código de barras)"
              className="pl-8"
              aria-label="Buscar producto"
              autoComplete="off"
              autoFocus
            />
          </div>
          <Button variant="outline" onClick={() => setCamaraOpen(true)}>
            <ScanBarcodeIcon data-icon="inline-start" />
            Escanear
          </Button>
        </div>

        {productos.isPending ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : productos.data?.data.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {productos.data.data.map((p) => {
              const stock = disponibleDe(p)
              const reservado = p.stock_reservado ?? 0
              const enCarrito = carrito.find((l) => l.producto.id === p.id)
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => agregar(p)}
                  disabled={stock <= 0}
                  className={cn(
                    "flex flex-col items-start gap-1 rounded-xl border bg-card p-3 text-left transition-colors outline-none",
                    "hover:border-primary/50 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
                    "disabled:cursor-not-allowed disabled:opacity-50",
                    enCarrito && "border-primary"
                  )}
                >
                  <span className="line-clamp-2 text-sm font-medium">{p.nombre}</span>
                  <span className="text-base font-semibold tabular-nums">{formatMoney(p.precio_venta)}</span>
                  <span className={cn("text-xs", stock <= 0 ? "text-destructive" : "text-muted-foreground")}>
                    {stock <= 0
                      ? reservado > 0
                        ? "Agotado (en pedidos por cobrar)"
                        : "Sin stock"
                      : `Disponible ${formatQuantity(stock)} ${UNIDAD_LABEL[p.unidad].toLowerCase()}`}
                    {stock > 0 && reservado > 0 && ` · ${formatQuantity(reservado)} por cobrar`}
                    {enCarrito && ` · ${formatQuantity(cantidadDe(enCarrito))} en pedido`}
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-muted-foreground">No se encontraron productos.</p>
        )}

        {productos.data && productos.data.meta.last_page > 1 && (
          <DataPagination
            page={productos.data.meta.current_page}
            lastPage={productos.data.meta.last_page}
            from={productos.data.meta.from}
            to={productos.data.meta.to}
            total={productos.data.meta.total}
            onPageChange={setPage}
            disabled={productos.isFetching}
          />
        )}
      </section>

      {/* Pedido */}
      <aside className="flex h-fit flex-col gap-4 rounded-xl border bg-card p-4 lg:sticky lg:top-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <ShoppingCartIcon className="size-4" />
          Pedido
        </h2>

        {carrito.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Toca un producto para agregarlo.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {carrito.map((l) => {
              const cantidad = cantidadDe(l)
              const stock = disponibleDe(l.producto)
              const excede = cantidad > stock
              return (
                <li key={l.producto.id} className="flex flex-col gap-2 py-3 first:pt-0">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium">{l.producto.nombre}</span>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => quitar(l.producto.id)}
                      aria-label={`Quitar ${l.producto.nombre}`}
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon-sm"
                      onClick={() => cambiarCantidad(l.producto.id, String(Math.max(cantidad - 1, 1)))}
                      disabled={cantidad <= 1}
                      aria-label="Restar uno"
                    >
                      <MinusIcon />
                    </Button>
                    <Input
                      value={l.cantidad}
                      onChange={(e) => cambiarCantidad(l.producto.id, e.target.value)}
                      inputMode="decimal"
                      className="h-7 w-16 text-center tabular-nums"
                      aria-label={`Cantidad de ${l.producto.nombre}`}
                      aria-invalid={excede || cantidad <= 0}
                    />
                    <Button variant="outline" size="icon-sm" onClick={() => agregar(l.producto)} aria-label="Sumar uno">
                      <PlusIcon />
                    </Button>
                    <span className="ml-auto text-sm font-medium tabular-nums">
                      {formatMoney(redondear(cantidad * l.producto.precio_venta))}
                    </span>
                  </div>
                  {excede ? (
                    <p className="text-xs text-destructive">Solo hay {formatQuantity(stock)} disponible(s).</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">{formatMoney(l.producto.precio_venta)} c/u</p>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <Textarea
          value={observaciones}
          onChange={(e) => setObservaciones(e.target.value)}
          placeholder="Nota para caja (opcional)"
          rows={2}
          maxLength={500}
          aria-label="Observaciones del pedido"
        />

        <div className="flex items-baseline justify-between border-t pt-4">
          <span className="text-sm text-muted-foreground">Total</span>
          <span className="text-2xl font-bold tabular-nums">{formatMoney(total)}</span>
        </div>

        <div className="flex gap-2">
          {carrito.length > 0 && (
            <Button variant="outline" onClick={() => setCarrito([])} disabled={crear.isPending}>
              Vaciar
            </Button>
          )}
          <Button
            className="flex-1"
            onClick={enviar}
            disabled={carrito.length === 0 || lineaInvalida || crear.isPending}
          >
            <SendIcon data-icon="inline-start" />
            {crear.isPending ? "Enviando…" : "Enviar a caja"}
          </Button>
        </div>
      </aside>

      <CameraScannerDialog
        open={camaraOpen}
        onOpenChange={setCamaraOpen}
        onDetected={(codigo) => void agregarPorCodigo(codigo)}
        continuo
        title="Escanear productos"
      />
    </div>
  )
}
