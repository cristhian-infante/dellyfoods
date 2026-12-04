import { PageHeader } from "@/components/shared/page-header"
import { SucursalPicker } from "@/components/shared/sucursal-picker"
import { Skeleton } from "@/components/ui/skeleton"
import { ListaGastos } from "@/features/gastos/components/lista-gastos"
import { RegistrarGastoForm } from "@/features/gastos/components/registrar-gasto-form"
import { useSucursalTrabajo } from "@/hooks/use-sucursal-trabajo"

/** Gastos operativos (luz, limpieza, planilla…): registrar y consultar por periodo y categoría. */
export default function GastosPage() {
  const { sucursalParam, sucursalId, isPending } = useSucursalTrabajo()
  const listo = !isPending && sucursalId !== undefined

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Gastos"
        description="Registra los gastos de la sucursal. Si se pagan en efectivo de la caja, se descuentan de la caja abierta."
        actions={<SucursalPicker />}
      />

      {!listo ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <RegistrarGastoForm sucursalId={sucursalId} sucursalParam={sucursalParam} />
          <ListaGastos sucursalId={sucursalId} habilitado={listo} />
        </div>
      )}
    </div>
  )
}
