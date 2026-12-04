import { cn } from "@/lib/utils"

export interface BarraDato {
  clave: string
  /** Texto bajo la barra (corto). */
  etiqueta: string
  /** Título del tooltip y de la fila en la tabla accesible. */
  etiquetaLarga: string
  valor: number
  /** Segunda línea del tooltip (ej. "4 tickets"). */
  detalle?: string
}

interface GraficoBarrasProps {
  datos: BarraDato[]
  formatValor: (valor: number) => string
  /** Barra destacada (color pleno y valor rotulado); el resto va atenuado. Sin ella, todas iguales. */
  resaltar?: string
  /** Nombre de la serie para la tabla de lectores de pantalla. */
  titulo: string
  className?: string
}

/**
 * Barras verticales de una sola serie (sin leyenda: el título de la tarjeta la nombra).
 * Tooltip al pasar el mouse por toda la columna; con muchas barras se rotula una de cada N.
 */
export function GraficoBarras({ datos, formatValor, resaltar, titulo, className }: GraficoBarrasProps) {
  const max = Math.max(...datos.map((d) => d.valor), 0)
  const cada = Math.max(1, Math.ceil(datos.length / 12))
  const ultimo = datos.length - 1

  return (
    <div className={className}>
      <div className={cn("flex h-48 items-end border-b border-border pt-6", datos.length > 31 ? "gap-px" : "gap-1.5")} aria-hidden>
        {datos.map((d) => {
          const alto = max > 0 ? Math.max((d.valor / max) * 100, d.valor > 0 ? 2 : 0) : 0
          const destacada = resaltar === undefined || resaltar === d.clave
          return (
            <div key={d.clave} className="group relative flex h-full min-w-0 flex-1 items-end justify-center">
              {resaltar === d.clave && d.valor > 0 && (
                <span
                  className="absolute -translate-y-full pb-1 text-xs font-medium whitespace-nowrap tabular-nums"
                  style={{ bottom: `${alto}%` }}
                >
                  {formatValor(d.valor)}
                </span>
              )}
              <div
                className={cn(
                  "w-full max-w-12 rounded-t-[4px] transition-opacity group-hover:opacity-80",
                  destacada ? "bg-primary" : "bg-primary/45",
                )}
                style={{ height: `${alto}%` }}
              />
              <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-md border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-md group-hover:block">
                <div className="font-medium first-letter:uppercase">{d.etiquetaLarga}</div>
                <div className="tabular-nums">
                  {formatValor(d.valor)}
                  {d.detalle && ` · ${d.detalle}`}
                </div>
              </div>
            </div>
          )
        })}
      </div>
      <div className={cn("mt-1.5 flex text-xs text-muted-foreground", datos.length > 31 ? "gap-px" : "gap-1.5")} aria-hidden>
        {datos.map((d, i) => (
          <span
            key={d.clave}
            className={cn(
              "min-w-0 flex-1 overflow-visible text-center whitespace-nowrap first-letter:uppercase",
              resaltar === d.clave && "font-medium text-foreground",
            )}
          >
            {i % cada === 0 || i === ultimo ? d.etiqueta : ""}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{titulo}</caption>
        <tbody>
          {datos.map((d) => (
            <tr key={d.clave}>
              <th scope="row">{d.etiquetaLarga}</th>
              <td>{formatValor(d.valor)}</td>
              {d.detalle && <td>{d.detalle}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
