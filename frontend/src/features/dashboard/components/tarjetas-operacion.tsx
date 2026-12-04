import { AlertTriangleIcon, ArrowRightIcon, CheckCircle2Icon, CircleDashedIcon } from "lucide-react"
import { Link } from "react-router-dom"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Indicador } from "@/features/dashboard/components/resumen-ventas"
import type { ConteoMonto, Dashboard, EstadoCaja } from "@/features/dashboard/types"
import { TURNO_LABEL } from "@/features/produccion/constants"
import { formatConContenido } from "@/features/productos/contenido"
import { formatMoney } from "@/lib/format"
import { PATHS } from "@/routes/paths"

function IrA({ to, children }: { to: string; children: string }) {
  return (
    <Button variant="ghost" size="sm" nativeButton={false} render={<Link to={to} />}>
      {children} <ArrowRightIcon />
    </Button>
  )
}

const horaFormatter = new Intl.DateTimeFormat("es-PE", { hour: "numeric", minute: "2-digit" })
const fechaCorta = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short" })

export function TarjetaCajas({ cajas }: { cajas: EstadoCaja[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{cajas.length === 1 ? "Caja" : "Cajas"}</CardTitle>
        <CardAction>
          <IrA to={PATHS.caja}>Ir a caja</IrA>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {cajas.map((c) => (
          <div key={c.sucursal_id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
            <div className="min-w-0">
              {cajas.length > 1 && <div className="font-medium">{c.sucursal}</div>}
              {c.sesion ? (
                <div className="text-xs text-muted-foreground">
                  Turno {TURNO_LABEL[c.sesion.turno].toLowerCase()} · {c.sesion.cajero}
                  {c.sesion.abierta_en && ` · desde ${horaFormatter.format(new Date(c.sesion.abierta_en))}`}
                </div>
              ) : (
                <div className="text-xs text-muted-foreground">No se puede cobrar hasta que se abra.</div>
              )}
            </div>
            {c.sesion ? (
              <div className="text-right">
                <Badge variant="secondary" className="mb-1">
                  <CheckCircle2Icon className="text-emerald-600" /> Abierta
                </Badge>
                <div className="text-sm tabular-nums">
                  Efectivo <span className="font-medium">{formatMoney(c.sesion.efectivo)}</span>
                </div>
              </div>
            ) : (
              <Badge variant="outline">
                <CircleDashedIcon /> Cerrada
              </Badge>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

export function TarjetaPorCobrar({ porCobrar }: { porCobrar: ConteoMonto }) {
  return (
    <Indicador
      titulo="Pedidos por cobrar"
      valor={porCobrar.cantidad}
      detalle={
        <div className="flex items-center justify-between gap-2">
          <span>{porCobrar.cantidad ? `${formatMoney(porCobrar.total)} en espera` : "No hay pedidos en espera"}</span>
          {porCobrar.cantidad > 0 && <IrA to={`${PATHS.ventas}?tab=cobro`}>Cobrar</IrA>}
        </div>
      }
    />
  )
}

export function TarjetasMisPedidos({ pedidos }: { pedidos: NonNullable<Dashboard["mis_pedidos"]> }) {
  const { pagada, pendiente_cobro: pendiente, anulada } = pedidos
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Indicador
        titulo="Mis ventas cobradas hoy"
        valor={formatMoney(pagada.total)}
        detalle={`${pagada.cantidad} ${pagada.cantidad === 1 ? "pedido" : "pedidos"}`}
      />
      <Indicador
        titulo="Mis pedidos por cobrar"
        valor={pendiente.cantidad}
        detalle={pendiente.cantidad ? `${formatMoney(pendiente.total)} esperando en caja` : "Ninguno en espera"}
      />
      <Indicador
        titulo="Pedidos anulados hoy"
        valor={anulada.cantidad}
        detalle={
          <div className="flex items-center justify-between gap-2">
            <span>Cancelados o anulados</span>
            <IrA to={`${PATHS.ventas}?tab=pedido`}>Nuevo pedido</IrA>
          </div>
        }
      />
    </div>
  )
}

export function TarjetaProduccion({
  produccion,
  hoy,
}: {
  produccion: NonNullable<Dashboard["produccion"]>
  /** Fecha del servidor (AAAA-MM-DD). */
  hoy: string
}) {
  const { hoy: conteo, pendientes } = produccion
  return (
    <Card>
      <CardHeader>
        <CardTitle>Producción</CardTitle>
        <CardDescription>
          Hoy: {conteo.completada} {conteo.completada === 1 ? "orden completada" : "órdenes completadas"} ·{" "}
          {conteo.borrador} en borrador
        </CardDescription>
        <CardAction>
          <IrA to={PATHS.produccion}>Ir a producción</IrA>
        </CardAction>
      </CardHeader>
      <CardContent>
        {pendientes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay órdenes pendientes de completar.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {pendientes.map((p) => (
              <li key={p.id} className="flex items-baseline justify-between gap-2 text-sm">
                <span className="min-w-0 truncate">
                  <span className="font-medium">#{p.id}</span> {p.productos.join(", ") || "Sin productos"}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {TURNO_LABEL[p.turno]}
                  {p.sucursal && ` · ${p.sucursal}`}
                  {p.fecha_produccion < hoy && (
                    <Badge variant="outline" className="ml-1.5">
                      Del {fechaCorta.format(new Date(`${p.fecha_produccion}T00:00:00`))}
                    </Badge>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export function TarjetaStockBajo({
  stock,
  sucursalId,
}: {
  stock: NonNullable<Dashboard["stock_bajo"]>
  sucursalId: number | null
}) {
  const filtro = `${PATHS.productos}?bajo_stock=1${sucursalId ? `&sucursal_id=${sucursalId}` : ""}`
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {stock.total > 0 && <AlertTriangleIcon className="size-4 text-amber-600" aria-hidden />}
          Stock bajo
          {stock.total > 0 && <Badge variant="secondary">{stock.total}</Badge>}
        </CardTitle>
        <CardDescription>Productos que llegaron a su stock mínimo.</CardDescription>
        {stock.total > 0 && (
          <CardAction>
            <IrA to={filtro}>Ver todos</IrA>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {stock.productos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todo el stock está por encima del mínimo.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {stock.productos.map((p) => (
              <li key={`${p.id}-${p.sucursal_id}`} className="flex items-baseline justify-between gap-2 text-sm">
                <span className="min-w-0 truncate">
                  {p.nombre}
                  {!sucursalId && <span className="ml-1.5 text-xs text-muted-foreground">{p.sucursal}</span>}
                </span>
                <span className="shrink-0 text-xs tabular-nums">
                  <span className={p.stock <= 0 ? "font-medium text-red-600" : "font-medium"}>
                    {p.stock <= 0 ? "Agotado" : formatConContenido(p.stock, p, "stock")}
                  </span>
                  <span className="text-muted-foreground"> / mín. {formatConContenido(p.stock_minimo, p, "stock")}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
