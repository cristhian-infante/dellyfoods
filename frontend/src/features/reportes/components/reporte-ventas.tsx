import { useState, type ReactNode } from "react"
import { isAxiosError } from "axios"
import { DownloadIcon, SearchIcon } from "lucide-react"
import { useSearchParams } from "react-router-dom"
import { toast } from "sonner"

import { GraficoBarras } from "@/components/shared/grafico-barras"
import { OptionsSelect } from "@/components/shared/options-select"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { METODO_PAGO_LABEL } from "@/features/caja/constants"
import { formatFecha, hoyLocal } from "@/features/compras/constants"
import { Indicador } from "@/features/dashboard/components/resumen-ventas"
import { UNIDAD_LABEL } from "@/features/productos/constants"
import { useSucursales } from "@/features/productos/hooks/use-productos"
import { useDescargarVentasExcel, useReporteVentas } from "@/features/reportes/hooks/use-reportes"
import type { FiltrosReporte, ReporteVentas as Reporte } from "@/features/reportes/types"
import { TIPO_COMPROBANTE_LABEL } from "@/features/ventas/constants"
import { formatMoney, formatQuantity } from "@/lib/format"
import { getApiErrorMessage } from "@/lib/http"

const TODAS = "todas"
const PRODUCTOS_VISIBLES = 15

/** Rangos rápidos (fechas locales "AAAA-MM-DD"). */
function rangos(hoy: Date) {
  const f = (d: Date) => hoyLocal(d)
  const dia = (n: number) => new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + n)
  const inicioSemana = dia(-((hoy.getDay() + 6) % 7)) // lunes
  return {
    hoy: { label: "Hoy", desde: f(hoy), hasta: f(hoy) },
    ayer: { label: "Ayer", desde: f(dia(-1)), hasta: f(dia(-1)) },
    semana: { label: "Esta semana", desde: f(inicioSemana), hasta: f(hoy) },
    mes: { label: "Este mes", desde: f(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), hasta: f(hoy) },
    mesPasado: {
      label: "Mes pasado",
      desde: f(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)),
      hasta: f(new Date(hoy.getFullYear(), hoy.getMonth(), 0)),
    },
    anio: { label: "Este año", desde: f(new Date(hoy.getFullYear(), 0, 1)), hasta: f(hoy) },
  }
}

const diaCorto = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short" })
const diaLargo = new Intl.DateTimeFormat("es-PE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
const mesCorto = new Intl.DateTimeFormat("es-PE", { month: "short", year: "2-digit" })
const mesLargo = new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric" })

export function ReporteVentas() {
  const { user } = useAuth()
  const accedeATodas = user?.sucursal_id == null
  const sucursales = useSucursales()
  const [searchParams, setSearchParams] = useSearchParams()
  const [predefinidos] = useState(() => rangos(new Date()))

  const desde = searchParams.get("desde") ?? predefinidos.mes.desde
  const hasta = searchParams.get("hasta") ?? predefinidos.mes.hasta
  const sucursalElegida = Number(searchParams.get("sucursal")) || undefined
  const filtros: FiltrosReporte = { desde, hasta, sucursal_id: accedeATodas ? sucursalElegida : undefined }
  const rangoValido = !!desde && !!hasta && desde <= hasta

  const reporte = useReporteVentas(filtros, rangoValido)
  const descargar = useDescargarVentasExcel()

  const actualizar = (cambios: Record<string, string | undefined>) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(cambios)) {
          if (v) next.set(k, v)
          else next.delete(k)
        }
        return next
      },
      { replace: true },
    )

  const rangoActivo = Object.entries(predefinidos).find(([, r]) => r.desde === desde && r.hasta === hasta)?.[0]

  const bajarExcel = async () => {
    try {
      await descargar.mutateAsync(filtros)
    } catch (err) {
      toast.error(
        isAxiosError(err) || !(err instanceof Error)
          ? getApiErrorMessage(err, "No se pudo descargar el Excel.")
          : err.message,
      )
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(predefinidos).map(([clave, r]) => (
            <Button
              key={clave}
              size="sm"
              variant={rangoActivo === clave ? "default" : "outline"}
              onClick={() => actualizar({ desde: r.desde, hasta: r.hasta })}
            >
              {r.label}
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="date"
            aria-label="Desde"
            value={desde}
            max={hasta || undefined}
            onChange={(e) => e.target.value && actualizar({ desde: e.target.value })}
            className="w-40"
          />
          <span className="text-sm text-muted-foreground">al</span>
          <Input
            type="date"
            aria-label="Hasta"
            value={hasta}
            min={desde || undefined}
            max={predefinidos.hoy.hasta}
            onChange={(e) => e.target.value && actualizar({ hasta: e.target.value })}
            className="w-40"
          />
        </div>
        {accedeATodas && (
          <OptionsSelect
            aria-label="Sucursal"
            className="w-52"
            value={sucursalElegida ? String(sucursalElegida) : TODAS}
            onValueChange={(v) => actualizar({ sucursal: v && v !== TODAS ? v : undefined })}
            options={[
              { value: TODAS, label: "Todas las sucursales" },
              ...(sucursales.data ?? []).map((s) => ({ value: String(s.id), label: s.nombre })),
            ]}
          />
        )}
        <Button className="ml-auto" disabled={!rangoValido || descargar.isPending} onClick={() => void bajarExcel()}>
          <DownloadIcon /> {descargar.isPending ? "Generando…" : "Descargar Excel"}
        </Button>
      </div>

      {!rangoValido ? (
        <Aviso>La fecha inicial debe ser anterior o igual a la final.</Aviso>
      ) : reporte.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
          <Skeleton className="h-72 sm:col-span-2 xl:col-span-4" />
        </div>
      ) : reporte.isError ? (
        <Aviso>{getApiErrorMessage(reporte.error, "No se pudo cargar el reporte.", ["desde", "hasta"])}</Aviso>
      ) : (
        <Contenido r={reporte.data} />
      )}
    </div>
  )
}

function Aviso({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{children}</div>
}

function Contenido({ r }: { r: Reporte }) {
  const { resumen } = r
  const porMes = r.agrupacion === "mes"
  const periodoTexto = r.desde === r.hasta ? formatFecha(r.desde) : `${formatFecha(r.desde)} al ${formatFecha(r.hasta)}`
  const bruto = resumen.total + resumen.descuentos

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador titulo="Total vendido" valor={formatMoney(resumen.total)} detalle={periodoTexto} />
        <Indicador
          titulo="Tickets cobrados"
          valor={resumen.tickets}
          detalle={`Ticket promedio ${formatMoney(resumen.ticket_promedio)}`}
        />
        <Indicador
          titulo="Descuentos"
          valor={formatMoney(resumen.descuentos)}
          detalle={bruto > 0 ? `${((resumen.descuentos / bruto) * 100).toFixed(1)}% de lo vendido` : "—"}
        />
        <Indicador
          titulo="Ventas anuladas"
          valor={resumen.anuladas.cantidad}
          detalle={
            resumen.anuladas.cantidad
              ? `${formatMoney(resumen.anuladas.total)} (no suman al total)`
              : "Ninguna en el periodo"
          }
        />
      </div>

      {r.por_periodo.length > 1 && (
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Ventas {porMes ? "por mes" : "por día"}</CardTitle>
            <CardDescription>
              {porMes ? "Periodo de más de 62 días: se agrupa por mes." : "Total cobrado por día."} Pasa el mouse sobre
              una barra para ver el detalle.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GraficoBarras
              titulo={`Ventas ${porMes ? "por mes" : "por día"}`}
              formatValor={formatMoney}
              datos={r.por_periodo.map((p) => {
                const fecha = new Date(porMes ? `${p.periodo}-01T00:00:00` : `${p.periodo}T00:00:00`)
                return {
                  clave: p.periodo,
                  etiqueta: (porMes ? mesCorto : diaCorto).format(fecha),
                  etiquetaLarga: (porMes ? mesLargo : diaLargo).format(fecha),
                  valor: p.total,
                  detalle: `${p.tickets} ${p.tickets === 1 ? "ticket" : "tickets"}`,
                }
              })}
            />
          </CardContent>
        </Card>
      )}

      <PorProducto productos={r.por_producto} />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <TablaResumen
          titulo="Por método de pago"
          columnas={["Método", "Pagos"]}
          filas={r.por_metodo.map((m) => ({
            clave: m.metodo_pago,
            nombre: METODO_PAGO_LABEL[m.metodo_pago],
            cantidad: m.pagos,
            total: m.total,
          }))}
        />
        <TablaResumen
          titulo="Por comprobante"
          columnas={["Comprobante", "Cantidad"]}
          filas={r.por_comprobante.map((c) => ({
            clave: c.tipo_comprobante,
            nombre: TIPO_COMPROBANTE_LABEL[c.tipo_comprobante],
            cantidad: c.cantidad,
            total: c.total,
          }))}
        />
        <TablaResumen
          titulo="Por vendedor"
          descripcion="Quien armó el pedido."
          columnas={["Vendedor", "Tickets"]}
          filas={r.por_vendedor.map((u) => ({ clave: String(u.user_id), nombre: u.nombre, cantidad: u.tickets, total: u.total }))}
        />
        <TablaResumen
          titulo="Por cajero"
          descripcion="Quien cobró."
          columnas={["Cajero", "Tickets"]}
          filas={r.por_cajero.map((u) => ({ clave: String(u.user_id), nombre: u.nombre, cantidad: u.tickets, total: u.total }))}
        />
        {r.por_sucursal.length > 0 && (
          <TablaResumen
            titulo="Por sucursal"
            columnas={["Sucursal", "Tickets"]}
            filas={r.por_sucursal.map((s) => ({
              clave: String(s.sucursal_id),
              nombre: s.nombre,
              cantidad: s.tickets,
              total: s.total,
            }))}
          />
        )}
      </div>
    </>
  )
}

interface FilaResumen {
  clave: string
  nombre: string
  cantidad: number
  total: number
}

function TablaResumen({
  titulo,
  descripcion,
  columnas,
  filas,
}: {
  titulo: string
  descripcion?: string
  columnas: [string, string]
  filas: FilaResumen[]
}) {
  const total = filas.reduce((s, f) => s + f.total, 0)
  const cantidad = filas.reduce((s, f) => s + f.cantidad, 0)
  return (
    <Card>
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
        {descripcion && <CardDescription>{descripcion}</CardDescription>}
      </CardHeader>
      <CardContent>
        {filas.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin ventas en el periodo.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{columnas[0]}</TableHead>
                <TableHead className="text-right">{columnas[1]}</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="w-16 text-right">%</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.map((f) => (
                <TableRow key={f.clave}>
                  <TableCell>{f.nombre}</TableCell>
                  <TableCell className="text-right tabular-nums">{f.cantidad}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(f.total)}</TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">
                    {total > 0 ? `${Math.round((f.total / total) * 100)}%` : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell>Total</TableCell>
                <TableCell className="text-right tabular-nums">{cantidad}</TableCell>
                <TableCell className="text-right tabular-nums">{formatMoney(total)}</TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

function PorProducto({ productos }: { productos: Reporte["por_producto"] }) {
  const [busqueda, setBusqueda] = useState("")
  const [todos, setTodos] = useState(false)
  const q = busqueda.trim().toLowerCase()
  const filtrados = q
    ? productos.filter(
        (p) =>
          p.nombre.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.categoria ?? "").toLowerCase().includes(q),
      )
    : productos
  const visibles = todos || q ? filtrados : filtrados.slice(0, PRODUCTOS_VISIBLES)

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Por producto</CardTitle>
        <CardDescription>
          {productos.length} {productos.length === 1 ? "producto vendido" : "productos vendidos"}, ordenados por monto.
        </CardDescription>
        {productos.length > 0 && (
          <CardAction>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Producto, SKU o categoría"
                aria-label="Buscar producto en el reporte"
                className="w-60 pl-8"
              />
            </div>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {productos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin ventas en el periodo.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Producto</TableHead>
                  <TableHead>Categoría</TableHead>
                  <TableHead className="text-right">Cantidad</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="w-40">% del total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibles.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-6 text-center text-muted-foreground">
                      Ningún producto coincide con la búsqueda.
                    </TableCell>
                  </TableRow>
                ) : (
                  visibles.map((p) => (
                    <TableRow key={p.producto_id}>
                      <TableCell className="text-muted-foreground tabular-nums">{productos.indexOf(p) + 1}</TableCell>
                      <TableCell>
                        <div className="font-medium">{p.nombre}</div>
                        <div className="text-xs text-muted-foreground">{p.sku}</div>
                      </TableCell>
                      <TableCell>{p.categoria ?? "—"}</TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">
                        {formatQuantity(p.cantidad)} {UNIDAD_LABEL[p.unidad] ?? p.unidad}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{formatMoney(p.total)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 rounded-full bg-muted">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${p.participacion}%` }} />
                          </div>
                          <span className="w-12 text-right text-xs text-muted-foreground tabular-nums">
                            {p.participacion}%
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
        {!q && filtrados.length > PRODUCTOS_VISIBLES && (
          <div className="mt-3 text-center">
            <Button variant="ghost" size="sm" onClick={() => setTodos((v) => !v)}>
              {todos ? `Ver solo los ${PRODUCTOS_VISIBLES} primeros` : `Ver los ${filtrados.length} productos`}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
