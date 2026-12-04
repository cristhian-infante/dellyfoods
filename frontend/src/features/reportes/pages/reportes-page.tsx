import { PageHeader } from "@/components/shared/page-header"
import { ReporteVentas } from "@/features/reportes/components/reporte-ventas"

export default function ReportesPage() {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Reporte de ventas"
        description="Ventas cobradas del periodo por día, producto, vendedor, cajero y método de pago. Descárgalo en Excel."
      />
      <ReporteVentas />
    </div>
  )
}
