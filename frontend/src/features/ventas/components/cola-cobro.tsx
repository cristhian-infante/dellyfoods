import { useState } from "react"
import { ClockIcon, TriangleAlertIcon, XIcon } from "lucide-react"
import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { usePermissions } from "@/features/auth/hooks/use-permissions"
import { PERMISSIONS } from "@/features/auth/permissions"
import { useCajaActual } from "@/features/caja/hooks/use-caja"
import { AnularVentaDialog } from "@/features/ventas/components/anular-venta-dialog"
import { CobroDialog } from "@/features/ventas/components/cobro-dialog"
import { useVentas } from "@/features/ventas/hooks/use-ventas"
import type { Venta } from "@/features/ventas/types"
import { formatMoney } from "@/lib/format"
import { PATHS } from "@/routes/paths"

const horaFormatter = new Intl.DateTimeFormat("es-PE", { timeStyle: "short" })

/** Pedidos enviados por los vendedores, del más antiguo al más reciente. */
export function ColaCobro({ sucursalId, habilitado }: { sucursalId?: number; habilitado: boolean }) {
  const { can } = usePermissions()
  const caja = useCajaActual(sucursalId, habilitado)
  const pendientes = useVentas(
    { estado: "pendiente_cobro", sucursal_id: sucursalId, per_page: 50 },
    { enabled: habilitado, refetchInterval: 10_000 }
  )
  const [cobrando, setCobrando] = useState<number | null>(null)
  const [anulando, setAnulando] = useState<Venta | null>(null)
  const hayCaja = Boolean(caja.data)

  return (
    <div className="flex flex-col gap-4">
      {caja.isSuccess && !hayCaja && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <TriangleAlertIcon className="size-4 shrink-0" />
          <span className="flex-1">No hay caja abierta en esta sucursal. Ábrela para poder cobrar.</span>
          <Button size="sm" variant="outline" nativeButton={false} render={<Link to={PATHS.caja} />}>
            Ir a Caja
          </Button>
        </div>
      )}

      {pendientes.isPending ? (
        <Skeleton className="h-40" />
      ) : !pendientes.data?.data.length ? (
        <div className="flex flex-col items-center gap-1 rounded-xl border border-dashed py-14 text-center">
          <p className="font-medium">No hay pedidos por cobrar</p>
          <p className="text-sm text-muted-foreground">Los pedidos de los vendedores aparecerán aquí.</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {pendientes.data.data.map((v) => (
            <li key={v.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">Pedido #{v.id}</p>
                  <p className="text-sm text-muted-foreground">
                    {v.vendedor} · {v.items_count} {v.items_count === 1 ? "producto" : "productos"}
                  </p>
                </div>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <ClockIcon className="size-3" />
                  {v.creada_en ? horaFormatter.format(new Date(v.creada_en)) : ""}
                </span>
              </div>
              {v.observaciones && (
                <p className="line-clamp-2 rounded-md bg-muted px-2 py-1 text-xs">{v.observaciones}</p>
              )}
              <div className="mt-auto flex items-center justify-between gap-2">
                <span className="text-xl font-bold tabular-nums">{formatMoney(v.total)}</span>
                <div className="flex gap-2">
                  {can(PERMISSIONS.ventasAnular) && (
                    <Button variant="ghost" size="icon-sm" onClick={() => setAnulando(v)} aria-label="Cancelar pedido">
                      <XIcon />
                    </Button>
                  )}
                  <Button size="sm" onClick={() => setCobrando(v.id)} disabled={!hayCaja}>
                    Cobrar
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <CobroDialog ventaId={cobrando} onOpenChange={(open) => !open && setCobrando(null)} />
      <AnularVentaDialog venta={anulando} onOpenChange={(open) => !open && setAnulando(null)} />
    </div>
  )
}
