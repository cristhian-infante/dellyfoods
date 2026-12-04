import { useMemo, useState } from "react"
import { PlusIcon, TagsIcon, TriangleAlertIcon, XIcon } from "lucide-react"
import { useSearchParams } from "react-router-dom"
import { toast } from "sonner"

import { DataPagination } from "@/components/shared/data-pagination"
import { PageHeader } from "@/components/shared/page-header"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { usePermissions } from "@/features/auth/hooks/use-permissions"
import { PERMISSIONS } from "@/features/auth/permissions"
import { AjusteStockDialog } from "@/features/productos/components/ajuste-stock-dialog"
import { CategoriasSheet } from "@/features/productos/components/categorias-sheet"
import { KardexSheet } from "@/features/productos/components/kardex-sheet"
import { ProductoFormDialog } from "@/features/productos/components/producto-form-dialog"
import { ProductosTable, type ProductoAccion } from "@/features/productos/components/productos-table"
import { ProductosToolbar } from "@/features/productos/components/productos-toolbar"
import {
  useCambiarEstadoProducto,
  useProductos,
  useSucursales,
} from "@/features/productos/hooks/use-productos"
import type { EstadoFiltro, Producto, ProductoFiltros, TipoProducto } from "@/features/productos/types"
import { getApiErrorMessage } from "@/lib/http"

const PER_PAGE = 20

/** Lee los filtros desde la URL (así sobreviven a recargas y se pueden compartir). */
function filtrosDesdeUrl(params: URLSearchParams): ProductoFiltros {
  const numero = (key: string) => {
    const value = Number(params.get(key))
    return Number.isInteger(value) && value > 0 ? value : undefined
  }

  return {
    q: params.get("q") || undefined,
    categoria_id: numero("categoria_id"),
    tipo: (params.get("tipo") as TipoProducto | null) || undefined,
    estado: (params.get("estado") as EstadoFiltro | null) || "activos",
    bajo_stock: params.get("bajo_stock") === "1" || undefined,
    sucursal_id: numero("sucursal_id"),
    page: numero("page") ?? 1,
    per_page: PER_PAGE,
  }
}

export default function ProductosPage() {
  const { user } = useAuth()
  const { can } = usePermissions()
  const puedeGestionar = can(PERMISSIONS.productosGestionar)
  const puedeAjustar = can(PERMISSIONS.inventarioAjustar)
  const accedeATodas = user?.sucursal_id == null

  const [searchParams, setSearchParams] = useSearchParams()
  const filtros = useMemo(() => filtrosDesdeUrl(searchParams), [searchParams])
  const productos = useProductos(filtros)
  const sucursales = useSucursales()
  // Gerente sin filtro de sucursal: una columna de stock por sucursal.
  const vistaPorSucursal = accedeATodas && !filtros.sucursal_id
  // Conteo para el aviso: solo se necesita el total, no las filas.
  const bajoStock = useProductos({ estado: "activos", bajo_stock: true, sucursal_id: filtros.sucursal_id, per_page: 1 })
  const totalBajoStock = bajoStock.data?.meta.total ?? 0
  const hayFiltros = Boolean(
    filtros.q || filtros.categoria_id || filtros.tipo || filtros.bajo_stock || filtros.sucursal_id ||
      filtros.estado !== "activos"
  )

  const [toolbarKey, setToolbarKey] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [categoriasOpen, setCategoriasOpen] = useState(false)
  const [editando, setEditando] = useState<Producto | null>(null)
  const [ajustando, setAjustando] = useState<Producto | null>(null)
  const [kardex, setKardex] = useState<Producto | null>(null)
  const [cambiandoEstado, setCambiandoEstado] = useState<Producto | null>(null)
  const cambiarEstado = useCambiarEstadoProducto()

  /** Aplica cambios de filtro y vuelve a la página 1 (salvo que se cambie la página). */
  const actualizarFiltros = (cambios: Partial<ProductoFiltros>) => {
    const siguiente: ProductoFiltros = { ...filtros, page: 1, ...cambios }
    const params = new URLSearchParams()
    if (siguiente.q) params.set("q", siguiente.q)
    if (siguiente.categoria_id) params.set("categoria_id", String(siguiente.categoria_id))
    if (siguiente.tipo) params.set("tipo", siguiente.tipo)
    if (siguiente.estado && siguiente.estado !== "activos") params.set("estado", siguiente.estado)
    if (siguiente.bajo_stock) params.set("bajo_stock", "1")
    if (siguiente.sucursal_id) params.set("sucursal_id", String(siguiente.sucursal_id))
    if (siguiente.page && siguiente.page > 1) params.set("page", String(siguiente.page))
    setSearchParams(params, { replace: true })
  }

  const onAccion = (accion: ProductoAccion, producto: Producto) => {
    switch (accion) {
      case "editar":
        setEditando(producto)
        setFormOpen(true)
        break
      case "ajustar":
        setAjustando(producto)
        break
      case "kardex":
        setKardex(producto)
        break
      case "estado":
        setCambiandoEstado(producto)
        break
    }
  }

  const confirmarCambioEstado = async () => {
    if (!cambiandoEstado) return
    const activo = !cambiandoEstado.activo
    try {
      await cambiarEstado.mutateAsync({ id: cambiandoEstado.id, activo })
      toast.success(`Producto ${activo ? "activado" : "desactivado"}.`)
    } catch (err) {
      toast.error(getApiErrorMessage(err, "No se pudo cambiar el estado."))
    } finally {
      setCambiandoEstado(null)
    }
  }

  const meta = productos.data?.meta

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Productos"
        description={
          accedeATodas
            ? "Catálogo de productos e insumos con su stock por sucursal."
            : `Catálogo de productos e insumos. Stock de ${user?.sucursal?.nombre ?? "tu sucursal"}.`
        }
        actions={
          puedeGestionar && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setCategoriasOpen(true)}>
                <TagsIcon /> Categorías
              </Button>
              <Button
                onClick={() => {
                  setEditando(null)
                  setFormOpen(true)
                }}
              >
                <PlusIcon /> Nuevo producto
              </Button>
            </div>
          )
        }
      />

      {totalBajoStock > 0 && !filtros.bajo_stock && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-2 text-sm">
          <span className="flex items-center gap-2 text-destructive">
            <TriangleAlertIcon className="size-4" aria-hidden />
            {totalBajoStock === 1
              ? "1 producto llegó al stock mínimo."
              : `${totalBajoStock} productos llegaron al stock mínimo.`}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => actualizarFiltros({ bajo_stock: true, estado: "activos" })}
          >
            Ver cuáles
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          <ProductosToolbar
            key={toolbarKey /* remonta para vaciar el texto de búsqueda al limpiar */}
            filtros={filtros}
            onChange={actualizarFiltros}
            mostrarSucursal={accedeATodas}
          />
        </div>
        {hayFiltros && (
          <Button
            variant="ghost"
            onClick={() => {
              setSearchParams(new URLSearchParams(), { replace: true })
              setToolbarKey((k) => k + 1)
            }}
          >
            <XIcon /> Limpiar filtros
          </Button>
        )}
      </div>

      {productos.isError ? (
        <div className="rounded-lg border border-destructive/40 p-6 text-center text-sm text-destructive">
          {getApiErrorMessage(productos.error, "No se pudieron cargar los productos.")}{" "}
          <Button variant="link" onClick={() => productos.refetch()}>
            Reintentar
          </Button>
        </div>
      ) : (
        <ProductosTable
          productos={productos.data?.data}
          sucursales={vistaPorSucursal ? (sucursales.data ?? []) : null}
          isLoading={productos.isPending || (vistaPorSucursal && sucursales.isPending)}
          isFetching={productos.isFetching}
          puedeGestionar={puedeGestionar}
          puedeAjustar={puedeAjustar}
          onAccion={onAccion}
        />
      )}

      {meta && (
        <DataPagination
          page={meta.current_page}
          lastPage={meta.last_page}
          from={meta.from}
          to={meta.to}
          total={meta.total}
          onPageChange={(page) => actualizarFiltros({ page })}
          disabled={productos.isFetching}
        />
      )}

      {puedeGestionar && <CategoriasSheet open={categoriasOpen} onOpenChange={setCategoriasOpen} />}
      <ProductoFormDialog open={formOpen} onOpenChange={setFormOpen} producto={editando} />
      <AjusteStockDialog producto={ajustando} onOpenChange={(open) => !open && setAjustando(null)} />
      <KardexSheet producto={kardex} onOpenChange={(open) => !open && setKardex(null)} />

      <AlertDialog open={cambiandoEstado !== null} onOpenChange={(open) => !open && setCambiandoEstado(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {cambiandoEstado?.activo ? "¿Desactivar producto?" : "¿Activar producto?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {cambiandoEstado?.activo
                ? `"${cambiandoEstado?.nombre}" dejará de aparecer para vender y ajustar stock. Su historial se conserva.`
                : `"${cambiandoEstado?.nombre}" volverá a estar disponible.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarCambioEstado} disabled={cambiarEstado.isPending}>
              {cambiandoEstado?.activo ? "Desactivar" : "Activar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
