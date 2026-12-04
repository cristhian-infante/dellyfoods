import {
  HistoryIcon,
  MoreHorizontalIcon,
  PackagePlusIcon,
  PencilIcon,
  PowerIcon,
  PowerOffIcon,
  TriangleAlertIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { TIPO_PRODUCTO_LABEL, UNIDAD_LABEL } from "@/features/productos/constants"
import type { Producto, Sucursal } from "@/features/productos/types"
import { formatMoney, formatQuantity } from "@/lib/format"
import { cn } from "@/lib/utils"

export type ProductoAccion = "editar" | "ajustar" | "kardex" | "estado"

interface ProductosTableProps {
  productos: Producto[] | undefined
  /**
   * Vista de todas las sucursales: una columna de stock por sucursal.
   * `null` = se consulta una sola sucursal (una columna "Stock").
   */
  sucursales: Sucursal[] | null
  isLoading: boolean
  /** Atenúa la tabla mientras se cargan otros filtros o páginas. */
  isFetching: boolean
  puedeGestionar: boolean
  puedeAjustar: boolean
  onAccion: (accion: ProductoAccion, producto: Producto) => void
}

export function ProductosTable({
  productos,
  sucursales,
  isLoading,
  isFetching,
  puedeGestionar,
  puedeAjustar,
  onAccion,
}: ProductosTableProps) {
  const columnasStock = sucursales ?? [null]
  const totalColumnas = 5 + columnasStock.length
  // Columnas de ancho fijo (SKU 128 + Tipo 112 + Precio 96 + Acciones 48 + 112 por stock)
  // más 240px garantizados para Producto. Por debajo de eso la tabla hace scroll horizontal.
  const anchoMinimo = 384 + columnasStock.length * 112 + 240

  return (
    <div
      className={cn(
        "min-w-0 rounded-lg border transition-opacity",
        isFetching && !isLoading && "opacity-60"
      )}
    >
      <Table className="table-fixed" style={{ minWidth: anchoMinimo }}>
        <TableHeader>
          <TableRow>
            <TableHead className="w-32">SKU</TableHead>
            <TableHead>Producto</TableHead>
            <TableHead className="w-28">Tipo</TableHead>
            <TableHead className="w-24 text-right">Precio</TableHead>
            {columnasStock.map((sucursal) => (
              <TableHead key={sucursal?.id ?? "stock"} className="w-28 text-right">
                {sucursal ? <span title={sucursal.nombre}>{nombreCorto(sucursal.nombre)}</span> : "Stock"}
              </TableHead>
            ))}
            <TableHead className="w-12">
              <span className="sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: 5 }, (_, i) => (
              <TableRow key={i}>
                <TableCell colSpan={totalColumnas}>
                  <Skeleton className="h-6" />
                </TableCell>
              </TableRow>
            ))
          ) : !productos?.length ? (
            <TableRow>
              <TableCell colSpan={totalColumnas} className="h-24 text-center text-muted-foreground">
                No hay productos con estos filtros.
              </TableCell>
            </TableRow>
          ) : (
            productos.map((producto) => (
              <TableRow
                key={producto.id}
                className={cn("cursor-pointer", !producto.activo && "text-muted-foreground")}
                onClick={() => onAccion("kardex", producto)}
              >
                <TableCell className="truncate font-mono text-xs">{producto.sku}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium" title={producto.nombre}>
                      {producto.nombre}
                    </span>
                    {!producto.activo && <Badge variant="outline">Inactivo</Badge>}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {producto.categoria?.nombre ?? "Sin categoría"}
                  </div>
                </TableCell>
                <TableCell className="truncate">{TIPO_PRODUCTO_LABEL[producto.tipo]}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {/* Un insumo no se vende: su precio de venta no aplica. */}
                  {producto.tipo === "insumo" ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    formatMoney(producto.precio_venta)
                  )}
                </TableCell>
                {columnasStock.map((sucursal) => {
                  const cantidad = sucursal
                    ? (producto.stocks?.find((s) => s.sucursal_id === sucursal.id)?.cantidad ?? 0)
                    : producto.stock
                  const bajo = sucursal
                    ? producto.stock_minimo > 0 && (cantidad ?? 0) <= producto.stock_minimo
                    : producto.bajo_stock
                  return (
                    <TableCell key={sucursal?.id ?? "stock"} className="text-right">
                      <StockValue producto={producto} cantidad={cantidad} bajo={bajo && producto.activo} />
                    </TableCell>
                  )
                })}
                {/* Las acciones no deben abrir el kardex de la fila. */}
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <ProductoAcciones
                    producto={producto}
                    puedeGestionar={puedeGestionar}
                    puedeAjustar={puedeAjustar}
                    onAccion={onAccion}
                  />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )
}

/** "Panadería Principal" → "Principal" para que la cabecera no ocupe dos líneas. */
function nombreCorto(nombre: string) {
  const partes = nombre.trim().split(/\s+/)
  return partes.length > 1 ? partes.slice(1).join(" ") : nombre
}

/** Cantidad + unidad en una sola línea; si está bajo el mínimo, en rojo con ícono y tooltip. */
function StockValue({ producto, cantidad, bajo }: { producto: Producto; cantidad: number | null; bajo: boolean }) {
  const unidad = UNIDAD_LABEL[producto.unidad].toLowerCase()
  const valor = (
    <span className={cn("inline-flex items-center gap-1 tabular-nums", bajo && "font-semibold text-destructive")}>
      {bajo && <TriangleAlertIcon className="size-3.5" aria-hidden />}
      {formatQuantity(cantidad)}
      <span className={cn("text-xs font-normal", !bajo && "text-muted-foreground")}>{unidad}</span>
    </span>
  )

  if (!bajo) return valor

  return (
    <Tooltip>
      <TooltipTrigger render={<span />} aria-label={`Bajo stock: mínimo ${formatQuantity(producto.stock_minimo)} ${unidad}`}>
        {valor}
      </TooltipTrigger>
      <TooltipContent>
        En el mínimo o menos ({formatQuantity(producto.stock_minimo)} {unidad})
      </TooltipContent>
    </Tooltip>
  )
}

function ProductoAcciones({
  producto,
  puedeGestionar,
  puedeAjustar,
  onAccion,
}: Pick<ProductosTableProps, "puedeGestionar" | "puedeAjustar" | "onAccion"> & { producto: Producto }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label={`Acciones de ${producto.nombre}`} />}
      >
        <MoreHorizontalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuItem onClick={() => onAccion("kardex", producto)}>
          <HistoryIcon /> Ver kardex
        </DropdownMenuItem>
        {puedeAjustar && producto.activo && (
          <DropdownMenuItem onClick={() => onAccion("ajustar", producto)}>
            <PackagePlusIcon /> Ajustar stock
          </DropdownMenuItem>
        )}
        {puedeGestionar && (
          <>
            <DropdownMenuItem onClick={() => onAccion("editar", producto)}>
              <PencilIcon /> Editar
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant={producto.activo ? "destructive" : "default"}
              onClick={() => onAccion("estado", producto)}
            >
              {producto.activo ? <PowerOffIcon /> : <PowerIcon />}
              {producto.activo ? "Desactivar" : "Activar"}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
