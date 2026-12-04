import { METODO_PAGO_LABEL, METODOS_PAGO } from "@/features/caja/constants"
import type { MetodoPago, SaldoMetodo } from "@/features/caja/types"
import { formatMoney } from "@/lib/format"

/** Una tarjeta por método de pago: saldo actual y su desglose. */
export function ResumenMetodos({ resumen }: { resumen: Record<MetodoPago, SaldoMetodo> }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {METODOS_PAGO.map((metodo) => {
        const r = resumen[metodo]
        return (
          <div key={metodo} className="rounded-xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">{METODO_PAGO_LABEL[metodo]}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{formatMoney(r.saldo)}</p>
            <p className="mt-2 flex gap-3 text-xs text-muted-foreground tabular-nums">
              <span>Ingresos {formatMoney(r.ingresos)}</span>
              {r.egresos > 0 && <span className="text-destructive">Egresos {formatMoney(r.egresos)}</span>}
            </p>
          </div>
        )
      })}
    </div>
  )
}
