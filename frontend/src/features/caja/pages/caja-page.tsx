import { useState } from "react"
import { LockIcon } from "lucide-react"

import { DataPagination } from "@/components/shared/data-pagination"
import { PageHeader } from "@/components/shared/page-header"
import { SucursalPicker } from "@/components/shared/sucursal-picker"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { usePermissions } from "@/features/auth/hooks/use-permissions"
import { PERMISSIONS } from "@/features/auth/permissions"
import { AbrirCajaCard } from "@/features/caja/components/abrir-caja-card"
import { CerrarCajaDialog } from "@/features/caja/components/cerrar-caja-dialog"
import { MovimientosCajaTable } from "@/features/caja/components/movimientos-caja-table"
import { ResumenMetodos } from "@/features/caja/components/resumen-metodos"
import { SesionCajaSheet } from "@/features/caja/components/sesion-caja-sheet"
import { SesionesCajaTable } from "@/features/caja/components/sesiones-caja-table"
import { TURNO_LABEL } from "@/features/caja/constants"
import { useCajaActual, useSesionesCaja } from "@/features/caja/hooks/use-caja"
import type { SesionCaja } from "@/features/caja/types"
import { useSucursalTrabajo } from "@/hooks/use-sucursal-trabajo"
import { formatDateTime, formatMoney } from "@/lib/format"

export default function CajaPage() {
  const { can, canAccess } = usePermissions()
  const verHistorial = canAccess([PERMISSIONS.cajaVerSucursal, PERMISSIONS.cajaVerTodas])
  const actual = (
    <CajaActual puedeAbrir={can(PERMISSIONS.cajaAbrir)} puedeCerrar={can(PERMISSIONS.cajaCerrar)} />
  )

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Caja"
        description="Apertura, saldo por método de pago y cierre con arqueo de cada turno."
        actions={<SucursalPicker />}
      />

      {verHistorial ? (
        <Tabs defaultValue="actual" className="gap-4">
          <TabsList>
            <TabsTrigger value="actual">Turno actual</TabsTrigger>
            <TabsTrigger value="historial">Historial</TabsTrigger>
          </TabsList>
          <TabsContent value="actual">{actual}</TabsContent>
          <TabsContent value="historial">
            <HistorialCaja />
          </TabsContent>
        </Tabs>
      ) : (
        actual
      )}
    </div>
  )
}

function CajaActual({ puedeAbrir, puedeCerrar }: { puedeAbrir: boolean; puedeCerrar: boolean }) {
  const { sucursalId, sucursalParam, sucursales, isPending: cargandoSucursal } = useSucursalTrabajo()
  const actual = useCajaActual(sucursalParam, !cargandoSucursal && sucursalId !== undefined)
  const [cerrando, setCerrando] = useState(false)

  if (cargandoSucursal || actual.isPending) return <Skeleton className="h-64" />
  if (actual.isError) {
    return <p className="py-10 text-center text-sm text-destructive">No se pudo cargar la caja.</p>
  }

  const sesion = actual.data
  if (!sesion) {
    return puedeAbrir ? (
      <AbrirCajaCard
        sucursalId={sucursalParam}
        sucursalNombre={sucursales.find((s) => s.id === sucursalParam)?.nombre}
      />
    ) : (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed py-12 text-center">
        <LockIcon className="size-6 text-muted-foreground" />
        <p className="font-medium">No hay caja abierta</p>
        <p className="text-sm text-muted-foreground">El cajero debe abrir la caja del turno.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="font-semibold">
              {sesion.sucursal?.nombre} · Turno {TURNO_LABEL[sesion.turno].toLowerCase()}
            </span>
            <Badge>Abierta</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Abrió {sesion.abierta_por} · {formatDateTime(sesion.abierta_en)} · Fondo inicial{" "}
            {formatMoney(sesion.monto_inicial)}
          </p>
        </div>
        {puedeCerrar && (
          <Button variant="outline" onClick={() => setCerrando(true)}>
            <LockIcon data-icon="inline-start" />
            Cerrar caja
          </Button>
        )}
      </div>

      {sesion.resumen && <ResumenMetodos resumen={sesion.resumen} />}

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">Movimientos del turno</h2>
        <MovimientosCajaTable movimientos={sesion.movimientos ?? []} />
      </section>

      <CerrarCajaDialog sesion={sesion} open={cerrando} onOpenChange={setCerrando} />
    </div>
  )
}

function HistorialCaja() {
  const { accedeATodas, sucursalParam, isPending: cargandoSucursal } = useSucursalTrabajo()
  const [page, setPage] = useState(1)
  const [seleccionada, setSeleccionada] = useState<SesionCaja | null>(null)
  const sesiones = useSesionesCaja({ sucursal_id: sucursalParam, page }, !cargandoSucursal)

  return (
    <div className="flex flex-col gap-4">
      <SesionesCajaTable
        sesiones={sesiones.data?.data}
        isPending={sesiones.isPending}
        mostrarSucursal={accedeATodas && !sucursalParam}
        onSelect={setSeleccionada}
      />
      {sesiones.data && sesiones.data.meta.last_page > 1 && (
        <DataPagination
          page={sesiones.data.meta.current_page}
          lastPage={sesiones.data.meta.last_page}
          from={sesiones.data.meta.from}
          to={sesiones.data.meta.to}
          total={sesiones.data.meta.total}
          onPageChange={setPage}
          disabled={sesiones.isFetching}
        />
      )}
      <SesionCajaSheet
        sesionId={seleccionada?.id ?? null}
        onOpenChange={(open) => !open && setSeleccionada(null)}
      />
    </div>
  )
}
