import { useSearchParams } from "react-router-dom"

import { PageHeader } from "@/components/shared/page-header"
import { SucursalPicker } from "@/components/shared/sucursal-picker"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { usePermissions } from "@/features/auth/hooks/use-permissions"
import { PERMISSIONS } from "@/features/auth/permissions"
import { ColaCobro } from "@/features/ventas/components/cola-cobro"
import { HistorialVentas } from "@/features/ventas/components/historial-ventas"
import { NuevoPedido } from "@/features/ventas/components/nuevo-pedido"
import { useVentas } from "@/features/ventas/hooks/use-ventas"
import { useSucursalTrabajo } from "@/hooks/use-sucursal-trabajo"

type Pestana = "pedido" | "cobro" | "historial"

/**
 * Flujo de venta: el vendedor arma el pedido ("Nuevo pedido"), el cajero lo cobra
 * ("Por cobrar") y todos consultan lo emitido en "Ventas".
 */
export default function VentasPage() {
  const { can } = usePermissions()
  const puedePedir = can(PERMISSIONS.ventasCrearPedido)
  const puedeCobrar = can(PERMISSIONS.ventasCobrar)
  const { sucursalParam, sucursalId, isPending } = useSucursalTrabajo()
  const listo = !isPending && sucursalId !== undefined

  const [searchParams, setSearchParams] = useSearchParams()
  const disponibles: Pestana[] = [
    ...(puedePedir ? (["pedido"] as const) : []),
    ...(puedeCobrar ? (["cobro"] as const) : []),
    "historial",
  ]
  const solicitada = searchParams.get("tab") as Pestana | null
  // Quien cobra entra directo a la cola; el vendedor, al punto de venta.
  const pestana =
    solicitada && disponibles.includes(solicitada) ? solicitada : puedeCobrar ? "cobro" : disponibles[0]

  const cambiarPestana = (valor: string) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set("tab", valor)
        return next
      },
      { replace: true }
    )

  // Misma consulta que la cola de cobro: se comparte la caché.
  const pendientes = useVentas(
    { estado: "pendiente_cobro", sucursal_id: sucursalParam, per_page: 50 },
    { enabled: puedeCobrar && listo, refetchInterval: 10_000 }
  )
  const totalPendientes = pendientes.data?.meta.total ?? 0

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Ventas"
        description="El vendedor arma el pedido y el cajero lo cobra emitiendo ticket, boleta o factura."
        actions={<SucursalPicker />}
      />

      {!listo ? (
        <Skeleton className="h-96" />
      ) : (
        <Tabs value={pestana} onValueChange={cambiarPestana} className="gap-4">
          <TabsList>
            {puedePedir && <TabsTrigger value="pedido">Nuevo pedido</TabsTrigger>}
            {puedeCobrar && (
              <TabsTrigger value="cobro">
                Por cobrar
                {totalPendientes > 0 && <Badge className="ml-1.5 h-5 min-w-5 px-1.5">{totalPendientes}</Badge>}
              </TabsTrigger>
            )}
            <TabsTrigger value="historial">Ventas</TabsTrigger>
          </TabsList>

          {puedePedir && (
            <TabsContent value="pedido">
              <NuevoPedido sucursalId={sucursalParam} />
            </TabsContent>
          )}
          {puedeCobrar && (
            <TabsContent value="cobro">
              <ColaCobro sucursalId={sucursalParam} habilitado={listo} />
            </TabsContent>
          )}
          <TabsContent value="historial">
            <HistorialVentas
              sucursalId={sucursalParam}
              habilitado={listo}
              esVendedor={puedePedir && !puedeCobrar}
            />
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}
