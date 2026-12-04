import { Link, useSearchParams } from "react-router-dom"
import { TruckIcon } from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { SucursalPicker } from "@/components/shared/sucursal-picker"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { HistorialCompras } from "@/features/compras/components/historial-compras"
import { NuevaCompra } from "@/features/compras/components/nueva-compra"
import { useSucursalTrabajo } from "@/hooks/use-sucursal-trabajo"
import { PATHS } from "@/routes/paths"

type Pestana = "nueva" | "historial"

/** Compras a proveedores: registrar lo que llega (suma stock y actualiza el costo) y consultar lo registrado. */
export default function ComprasPage() {
  const { sucursalParam, sucursalId, isPending } = useSucursalTrabajo()
  const listo = !isPending && sucursalId !== undefined

  const [searchParams, setSearchParams] = useSearchParams()
  const pestana: Pestana = searchParams.get("tab") === "historial" ? "historial" : "nueva"
  const cambiarPestana = (valor: string) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set("tab", valor)
        return next
      },
      { replace: true }
    )

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Compras"
        description="Registra la mercadería e insumos que llegan: suma el stock y actualiza el costo de cada producto."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" nativeButton={false} render={<Link to={PATHS.proveedores} />}>
              <TruckIcon /> Proveedores
            </Button>
            <SucursalPicker />
          </div>
        }
      />

      {!listo ? (
        <Skeleton className="h-96" />
      ) : (
        <Tabs value={pestana} onValueChange={cambiarPestana} className="gap-4">
          <TabsList>
            <TabsTrigger value="nueva">Nueva compra</TabsTrigger>
            <TabsTrigger value="historial">Historial</TabsTrigger>
          </TabsList>
          <TabsContent value="nueva">
            <NuevaCompra
              sucursalId={sucursalId}
              sucursalParam={sucursalParam}
              onRegistrada={() => cambiarPestana("historial")}
            />
          </TabsContent>
          <TabsContent value="historial">
            <HistorialCompras sucursalId={sucursalParam} habilitado={listo} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}
