import { useState } from "react"
import { SearchIcon, WalletIcon } from "lucide-react"

import { DataPagination } from "@/components/shared/data-pagination"
import { OptionsSelect } from "@/components/shared/options-select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { usePermissions } from "@/features/auth/hooks/use-permissions"
import { PERMISSIONS } from "@/features/auth/permissions"
import { METODO_PAGO_LABEL } from "@/features/caja/constants"
import { formatFecha, hoyLocal } from "@/features/compras/constants"
import { AnularGastoDialog } from "@/features/gastos/components/anular-gasto-dialog"
import { CATEGORIA_GASTO_CORTA, inicioDeMes } from "@/features/gastos/constants"
import { useGastos } from "@/features/gastos/hooks/use-gastos"
import type { CategoriaGasto, EstadoGastoFiltro, Gasto } from "@/features/gastos/types"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Valor del select para "sin filtro" (OptionsSelect reserva "" para "sin selección"). */
const TODAS = "todas"

const ESTADO_OPTIONS = [
  { value: "vigentes", label: "Vigentes" },
  { value: "anulados", label: "Anulados" },
  { value: "todos", label: "Todos" },
] as const

interface ListaGastosProps {
  sucursalId?: number
  habilitado: boolean
}

/** Gastos del periodo con el total por categoría. Clic en una categoría para filtrar. */
export function ListaGastos({ sucursalId, habilitado }: ListaGastosProps) {
  const { can } = usePermissions()
  const puedeAnular = can(PERMISSIONS.gastosGestionar)

  const [desde, setDesde] = useState(inicioDeMes())
  const [hasta, setHasta] = useState(hoyLocal())
  const [categoria, setCategoria] = useState<CategoriaGasto | typeof TODAS>(TODAS)
  const [estado, setEstado] = useState<EstadoGastoFiltro>("vigentes")
  const [busqueda, setBusqueda] = useState("")
  const q = useDebouncedValue(busqueda.trim(), 300)
  const [page, setPage] = useState(1)
  const [anulando, setAnulando] = useState<Gasto | null>(null)

  const gastos = useGastos(
    {
      sucursal_id: sucursalId,
      desde: desde || undefined,
      hasta: hasta || undefined,
      categoria: categoria === TODAS ? undefined : categoria,
      estado,
      q: q || undefined,
      page,
      per_page: 20,
    },
    habilitado
  )

  const conFiltro = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(1)
  }

  const resumen = gastos.data?.resumen

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Desde
          <Input type="date" value={desde} max={hasta || undefined} onChange={(e) => conFiltro(setDesde)(e.target.value)} className="w-40" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Hasta
          <Input type="date" value={hasta} min={desde || undefined} onChange={(e) => conFiltro(setHasta)(e.target.value)} className="w-40" />
        </label>
        <OptionsSelect
          aria-label="Estado"
          className="w-36"
          value={estado}
          onValueChange={(v) => conFiltro(setEstado)((v || "vigentes") as EstadoGastoFiltro)}
          options={ESTADO_OPTIONS}
        />
        <div className="relative min-w-0 flex-1 basis-52">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busqueda}
            onChange={(e) => conFiltro(setBusqueda)(e.target.value)}
            placeholder="Descripción o N° de recibo"
            className="pl-8"
            aria-label="Buscar gastos"
          />
        </div>
      </div>

      {/* Resumen del periodo: total y por categoría (solo vigentes). */}
      <div className="flex flex-col gap-3 rounded-lg border p-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            Total gastado del {formatFecha(desde)} al {formatFecha(hasta)}
          </span>
          <span className="text-2xl font-semibold tabular-nums">
            {resumen ? formatMoney(resumen.total) : "—"}
          </span>
        </div>
        {resumen && resumen.por_categoria.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <ChipCategoria activa={categoria === TODAS} onClick={() => conFiltro(setCategoria)(TODAS)}>
              Todas · {resumen.cantidad}
            </ChipCategoria>
            {resumen.por_categoria.map((c) => (
              <ChipCategoria
                key={c.categoria}
                activa={categoria === c.categoria}
                onClick={() => conFiltro(setCategoria)(categoria === c.categoria ? TODAS : c.categoria)}
              >
                {CATEGORIA_GASTO_CORTA[c.categoria]} · <span className="tabular-nums">{formatMoney(c.total)}</span>
              </ChipCategoria>
            ))}
          </div>
        )}
      </div>

      {gastos.isPending ? (
        <Skeleton className="h-64" />
      ) : !gastos.data?.data.length ? (
        <p className="py-12 text-center text-sm text-muted-foreground">No hay gastos con estos filtros.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Gasto</TableHead>
                <TableHead>Pago</TableHead>
                <TableHead className="text-right">Monto</TableHead>
                {puedeAnular && <TableHead className="w-24" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {gastos.data.data.map((g) => (
                <TableRow key={g.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatFecha(g.fecha_gasto)}</TableCell>
                  <TableCell className="max-w-80">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-medium">{g.descripcion}</span>
                      {g.anulado && <Badge variant="destructive">Anulado</Badge>}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {CATEGORIA_GASTO_CORTA[g.categoria]}
                      {g.numero_comprobante && ` · ${g.numero_comprobante}`}
                      {g.registrado_por && ` · ${g.registrado_por}`}
                      {g.sucursal && sucursalId === undefined && ` · ${g.sucursal.nombre}`}
                    </span>
                    {g.anulado && g.motivo_anulacion && (
                      <span className="block truncate text-xs text-destructive">
                        Anulado por {g.anulado_por ?? "—"}: {g.motivo_anulacion}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {METODO_PAGO_LABEL[g.metodo_pago]}
                    {g.pagado_desde_caja && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <WalletIcon className="size-3" aria-hidden /> de la caja
                      </span>
                    )}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-right font-medium tabular-nums",
                      g.anulado && "text-muted-foreground line-through"
                    )}
                  >
                    {formatMoney(g.monto)}
                  </TableCell>
                  {puedeAnular && (
                    <TableCell className="text-right">
                      {!g.anulado && (
                        <Button variant="ghost" size="sm" onClick={() => setAnulando(g)}>
                          Anular
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {gastos.data && gastos.data.meta.last_page > 1 && (
        <DataPagination
          page={gastos.data.meta.current_page}
          lastPage={gastos.data.meta.last_page}
          from={gastos.data.meta.from}
          to={gastos.data.meta.to}
          total={gastos.data.meta.total}
          onPageChange={setPage}
          disabled={gastos.isFetching}
        />
      )}

      <AnularGastoDialog gasto={anulando} onOpenChange={(open) => !open && setAnulando(null)} />
    </div>
  )
}

function ChipCategoria({
  activa,
  onClick,
  children,
}: {
  activa: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activa}
      className={cn(
        "rounded-full border px-3 py-1 text-xs transition-colors",
        activa ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"
      )}
    >
      {children}
    </button>
  )
}
