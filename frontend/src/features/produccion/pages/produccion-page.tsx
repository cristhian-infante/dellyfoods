import { useSearchParams } from "react-router-dom"

import { PageHeader } from "@/components/shared/page-header"
import { SucursalPicker } from "@/components/shared/sucursal-picker"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { OrdenesTab } from "@/features/produccion/components/ordenes-tab"
import { RecetasTab } from "@/features/produccion/components/recetas-tab"
import { useSucursalTrabajo } from "@/hooks/use-sucursal-trabajo"

type Pestana = "ordenes" | "recetas"

/** Órdenes de producción por turno (borrador → completada) y recetas. */
export default function ProduccionPage() {
  const { sucursalParam, sucursalId, isPending } = useSucursalTrabajo()
  const listo = !isPending && sucursalId !== undefined

  const [searchParams, setSearchParams] = useSearchParams()
  const pestana: Pestana = searchParams.get("tab") === "recetas" ? "recetas" : "ordenes"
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
        title="Producción"
        description="Planifica lo que se produce por turno y, al terminar, registra lo producido y los insumos usados."
        actions={<SucursalPicker />}
      />

      <Tabs value={pestana} onValueChange={cambiarPestana} className="gap-4">
        <TabsList>
          <TabsTrigger value="ordenes">Órdenes</TabsTrigger>
          <TabsTrigger value="recetas">Recetas</TabsTrigger>
        </TabsList>
        <TabsContent value="ordenes">
          {listo ? (
            <OrdenesTab sucursalId={sucursalId} sucursalParam={sucursalParam} habilitado={listo} />
          ) : (
            <Skeleton className="h-96" />
          )}
        </TabsContent>
        <TabsContent value="recetas">
          <RecetasTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}
