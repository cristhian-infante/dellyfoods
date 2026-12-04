import type { ReactNode } from "react"
import { ArrowDownRightIcon, ArrowUpRightIcon, MinusIcon } from "lucide-react"

import { GraficoBarras } from "@/components/shared/grafico-barras"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { METODO_PAGO_LABEL } from "@/features/caja/constants"
import type { ResumenVentas } from "@/features/dashboard/types"
import { UNIDAD_LABEL } from "@/features/productos/constants"
import { formatMoney, formatQuantity } from "@/lib/format"
import { cn } from "@/lib/utils"

const diaCorto = new Intl.DateTimeFormat("es-PE", { weekday: "short", day: "numeric" })
const diaLargo = new Intl.DateTimeFormat("es-PE", { weekday: "long", day: "numeric", month: "long" })
/** "2026-12-04" → fecha local (sin desfase por zona horaria). */
const aFecha = (iso: string) => new Date(`${iso}T00:00:00`)

export function Indicador({
  titulo,
  valor,
  detalle,
  className,
}: {
  titulo: string
  valor: ReactNode
  detalle?: ReactNode
  className?: string
}) {
  return (
    <Card size="sm" className={className}>
      <CardHeader>
        <CardDescription>{titulo}</CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums">{valor}</CardTitle>
      </CardHeader>
      {detalle && <CardContent className="text-xs text-muted-foreground">{detalle}</CardContent>}
    </Card>
  )
}

/** "+12% vs ayer" con flecha; sin ventas ayer no hay porcentaje que mostrar. */
function Variacion({ hoy, ayer }: { hoy: number; ayer: number }) {
  if (ayer <= 0) return <span>Ayer: sin ventas</span>
  const pct = Math.round(((hoy - ayer) / ayer) * 100)
  const Icono = pct > 0 ? ArrowUpRightIcon : pct < 0 ? ArrowDownRightIcon : MinusIcon
  return (
    <span className="inline-flex items-center gap-1">
      <Icono
        className={cn("size-3.5", pct > 0 && "text-emerald-600", pct < 0 && "text-red-600")}
        aria-hidden
      />
      {pct > 0 ? "+" : ""}
      {pct}% vs ayer ({formatMoney(ayer)})
    </span>
  )
}

export function IndicadoresVentas({ ventas }: { ventas: ResumenVentas }) {
  const { hoy, ayer, ganancia } = ventas
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2", ganancia ? "xl:grid-cols-4" : "xl:grid-cols-3")}>
      <Indicador
        titulo="Ventas de hoy"
        valor={formatMoney(hoy.total)}
        detalle={<Variacion hoy={hoy.total} ayer={ayer.total} />}
      />
      <Indicador
        titulo="Tickets cobrados"
        valor={hoy.tickets}
        detalle={hoy.tickets ? `Ticket promedio ${formatMoney(hoy.ticket_promedio)}` : "Aún no hay cobros hoy"}
      />
      <Indicador titulo="Gastos de hoy" valor={formatMoney(ventas.gastos_hoy)} detalle="Gastos vigentes registrados hoy" />
      {ganancia && (
        <Indicador
          titulo="Ganancia estimada"
          valor={formatMoney(ganancia.ganancia)}
          detalle={
            ganancia.margen === null
              ? "Ventas menos costo de los productos"
              : `Margen ${ganancia.margen}% · costo ${formatMoney(ganancia.costo)}`
          }
        />
      )}
    </div>
  )
}

/** Barras de los últimos 7 días (una sola serie: sin leyenda; hoy resaltado y rotulado). */
export function VentasSemana({ dias }: { dias: ResumenVentas["ultimos_dias"] }) {
  const ultimo = dias.at(-1)?.fecha
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Ventas de los últimos 7 días</CardTitle>
        <CardDescription>Total cobrado por día. Pasa el mouse sobre una barra para ver el detalle.</CardDescription>
      </CardHeader>
      <CardContent>
        <GraficoBarras
          titulo="Ventas de los últimos 7 días"
          formatValor={formatMoney}
          resaltar={ultimo}
          datos={dias.map((d) => ({
            clave: d.fecha,
            etiqueta: d.fecha === ultimo ? "Hoy" : diaCorto.format(aFecha(d.fecha)),
            etiquetaLarga: diaLargo.format(aFecha(d.fecha)),
            valor: d.total,
            detalle: `${d.tickets} ${d.tickets === 1 ? "ticket" : "tickets"}`,
          }))}
        />
      </CardContent>
    </Card>
  )
}

export function CobrosPorMetodo({ metodos }: { metodos: ResumenVentas["por_metodo"] }) {
  const total = metodos.reduce((s, m) => s + m.total, 0)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Cobrado hoy por método</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {metodos.map((m) => {
          const pct = total > 0 ? (m.total / total) * 100 : 0
          return (
            <div key={m.metodo_pago} className="flex flex-col gap-1">
              <div className="flex justify-between text-sm">
                <span>{METODO_PAGO_LABEL[m.metodo_pago]}</span>
                <span className="tabular-nums">
                  {formatMoney(m.total)}
                  {total > 0 && <span className="ml-1.5 text-xs text-muted-foreground">{Math.round(pct)}%</span>}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}

export function MasVendidos({ productos }: { productos: ResumenVentas["mas_vendidos"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Más vendidos hoy</CardTitle>
        <CardDescription>Por monto cobrado.</CardDescription>
      </CardHeader>
      <CardContent>
        {productos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aún no hay ventas cobradas hoy.</p>
        ) : (
          <ol className="flex flex-col gap-2.5">
            {productos.map((p, i) => (
              <li key={p.producto_id} className="flex items-baseline gap-2 text-sm">
                <span className="w-4 text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{p.descripcion}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatQuantity(p.cantidad)} {UNIDAD_LABEL[p.unidad] ?? p.unidad}
                </span>
                <span className="w-24 text-right font-medium tabular-nums">{formatMoney(p.total)}</span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  )
}
