import { RefreshCwIcon } from "lucide-react"
import { useSearchParams } from "react-router-dom"

import { OptionsSelect } from "@/components/shared/options-select"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/hooks/use-auth"
import {
  CobrosPorMetodo,
  IndicadoresVentas,
  MasVendidos,
  VentasSemana,
} from "@/features/dashboard/components/resumen-ventas"
import {
  TarjetaCajas,
  TarjetaPorCobrar,
  TarjetaProduccion,
  TarjetaStockBajo,
  TarjetasMisPedidos,
} from "@/features/dashboard/components/tarjetas-operacion"
import { useDashboard } from "@/features/dashboard/hooks/use-dashboard"
import { useSucursales } from "@/features/productos/hooks/use-productos"
import { getApiErrorMessage } from "@/lib/http"

const TODAS = "todas"
const fechaLarga = new Intl.DateTimeFormat("es-PE", { weekday: "long", day: "numeric", month: "long" })

function saludo(): string {
  const hora = new Date().getHours()
  return hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches"
}

export default function DashboardPage() {
  const { user } = useAuth()
  const accedeATodas = user?.sucursal_id == null
  const sucursales = useSucursales()
  const [searchParams, setSearchParams] = useSearchParams()

  // El gerente ve todas por defecto y puede elegir una; el resto, siempre la suya.
  const elegida = Number(searchParams.get("sucursal")) || undefined
  const sucursalId = accedeATodas ? elegida : (user?.sucursal_id ?? undefined)
  const dashboard = useDashboard(sucursalId)
  const d = dashboard.data

  const elegirSucursal = (valor: string) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (valor && valor !== TODAS) next.set("sucursal", valor)
        else next.delete("sucursal")
        return next
      },
      { replace: true },
    )

  // La fecha la da el servidor (hora de Perú), no el reloj de la PC.
  const fecha = d ? fechaLarga.format(new Date(`${d.fecha}T00:00:00`)) : null
  const alcance = accedeATodas
    ? (sucursales.data?.find((s) => s.id === elegida)?.nombre ?? "Todas las sucursales")
    : (user?.sucursal?.nombre ?? "")

  const operacion = d && (d.cajas || d.por_cobrar || d.ventas || d.produccion || d.stock_bajo)

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={`${saludo()}${user?.name ? `, ${user.name.split(" ")[0]}` : ""}`}
        description={[fecha ? `Resumen de hoy, ${fecha}` : "Resumen de hoy", alcance].filter(Boolean).join(" · ")}
        actions={
          <>
            {accedeATodas && (
              <OptionsSelect
                aria-label="Sucursal"
                className="w-52"
                value={elegida ? String(elegida) : TODAS}
                onValueChange={elegirSucursal}
                options={[
                  { value: TODAS, label: "Todas las sucursales" },
                  ...(sucursales.data ?? [])
                    .filter((s) => s.activo)
                    .map((s) => ({ value: String(s.id), label: s.nombre })),
                ]}
              />
            )}
            <Button
              variant="outline"
              size="icon"
              aria-label="Actualizar"
              title="Actualizar (se actualiza solo cada minuto)"
              disabled={dashboard.isFetching}
              onClick={() => void dashboard.refetch()}
            >
              <RefreshCwIcon className={dashboard.isFetching ? "animate-spin" : undefined} />
            </Button>
          </>
        }
      />

      {dashboard.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
          <Skeleton className="h-64 sm:col-span-2 xl:col-span-4" />
        </div>
      ) : dashboard.isError || !d ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          {getApiErrorMessage(dashboard.error, "No se pudo cargar el resumen.")}
        </div>
      ) : (
        <>
          {d.ventas && <IndicadoresVentas ventas={d.ventas} />}
          {d.mis_pedidos && <TarjetasMisPedidos pedidos={d.mis_pedidos} />}

          {d.ventas && (
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="min-w-0 lg:col-span-2">
                <VentasSemana dias={d.ventas.ultimos_dias} />
              </div>
              <CobrosPorMetodo metodos={d.ventas.por_metodo} />
            </div>
          )}

          {operacion && (
            <div className="grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-3">
              {(d.por_cobrar || d.cajas) && (
                <div className="flex flex-col gap-4">
                  {d.por_cobrar && <TarjetaPorCobrar porCobrar={d.por_cobrar} />}
                  {d.cajas && <TarjetaCajas cajas={d.cajas} />}
                </div>
              )}
              {d.ventas && <MasVendidos productos={d.ventas.mas_vendidos} />}
              {d.produccion && <TarjetaProduccion produccion={d.produccion} hoy={d.fecha} />}
              {d.stock_bajo && <TarjetaStockBajo stock={d.stock_bajo} sucursalId={d.sucursal_id} />}
            </div>
          )}
        </>
      )}
    </div>
  )
}
