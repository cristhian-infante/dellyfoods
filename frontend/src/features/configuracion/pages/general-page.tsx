import { PageHeader } from "@/components/shared/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { EmpresaForm } from "@/features/configuracion/components/empresa-form"
import { SucursalesCard } from "@/features/configuracion/components/sucursales-card"
import { useEmpresa } from "@/features/configuracion/hooks/use-empresa"

export default function ConfiguracionGeneralPage() {
  const empresa = useEmpresa()

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Configuración general" description="Datos de la empresa y de las sucursales que se imprimen en los comprobantes." />
      {empresa.data ? (
        <EmpresaForm empresa={empresa.data} />
      ) : empresa.isError ? (
        <p className="text-sm text-destructive">No se pudieron cargar los datos de la empresa.</p>
      ) : (
        <Skeleton className="h-96 max-w-3xl" />
      )}
      <SucursalesCard />
    </div>
  )
}
