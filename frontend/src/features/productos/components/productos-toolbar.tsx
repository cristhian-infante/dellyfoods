import { useEffect, useState } from "react"
import { SearchIcon } from "lucide-react"

import { OptionsSelect } from "@/components/shared/options-select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { ESTADO_FILTRO_OPTIONS, TIPO_PRODUCTO_OPTIONS } from "@/features/productos/constants"
import { useCategorias, useSucursales } from "@/features/productos/hooks/use-productos"
import type { ProductoFiltros } from "@/features/productos/types"
import { useDebouncedValue } from "@/hooks/use-debounced-value"

const TODAS = "todas"

interface ProductosToolbarProps {
  filtros: ProductoFiltros
  onChange: (cambios: Partial<ProductoFiltros>) => void
  /** Solo el gerente (sin sucursal asignada) puede ver el stock de otra sucursal. */
  mostrarSucursal: boolean
}

export function ProductosToolbar({ filtros, onChange, mostrarSucursal }: ProductosToolbarProps) {
  const categorias = useCategorias()
  const sucursales = useSucursales()

  // La búsqueda se escribe localmente y se aplica con debounce para no consultar en cada tecla.
  const [busqueda, setBusqueda] = useState(filtros.q ?? "")
  const busquedaDebounced = useDebouncedValue(busqueda.trim(), 350)
  useEffect(() => {
    if (busquedaDebounced !== (filtros.q ?? "")) onChange({ q: busquedaDebounced || undefined })
  }, [busquedaDebounced]) // eslint-disable-line react-hooks/exhaustive-deps

  const categoriaOptions = [
    { value: TODAS, label: "Todas las categorías" },
    ...(categorias.data ?? []).map((c) => ({ value: String(c.id), label: c.nombre })),
  ]
  const tipoOptions = [{ value: TODAS, label: "Todos los tipos" }, ...TIPO_PRODUCTO_OPTIONS]
  const sucursalOptions = [
    { value: TODAS, label: "Todas las sucursales" },
    ...(sucursales.data ?? []).map((s) => ({ value: String(s.id), label: s.nombre })),
  ]

  const toNumber = (value: string) => (value === TODAS ? undefined : Number(value))

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-72">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre, SKU o código"
          aria-label="Buscar productos"
          className="pl-8"
        />
      </div>

      <OptionsSelect
        aria-label="Categoría"
        className="w-full sm:w-48"
        value={filtros.categoria_id ? String(filtros.categoria_id) : TODAS}
        onValueChange={(v) => onChange({ categoria_id: toNumber(v) })}
        options={categoriaOptions}
      />

      <OptionsSelect
        aria-label="Tipo"
        className="w-full sm:w-40"
        value={filtros.tipo ?? TODAS}
        onValueChange={(v) => onChange({ tipo: v === TODAS ? undefined : (v as ProductoFiltros["tipo"]) })}
        options={tipoOptions}
      />

      <OptionsSelect
        aria-label="Estado"
        className="w-full sm:w-32"
        value={filtros.estado ?? "activos"}
        onValueChange={(v) => onChange({ estado: v as ProductoFiltros["estado"] })}
        options={ESTADO_FILTRO_OPTIONS}
      />

      {mostrarSucursal && (
        <OptionsSelect
          aria-label="Sucursal"
          className="w-full sm:w-48"
          value={filtros.sucursal_id ? String(filtros.sucursal_id) : TODAS}
          onValueChange={(v) => onChange({ sucursal_id: toNumber(v) })}
          options={sucursalOptions}
        />
      )}

      <div className="flex items-center gap-2 px-1">
        <Switch
          id="filtro-bajo-stock"
          checked={!!filtros.bajo_stock}
          onCheckedChange={(checked) => onChange({ bajo_stock: checked || undefined })}
        />
        <Label htmlFor="filtro-bajo-stock">Solo bajo stock</Label>
      </div>
    </div>
  )
}
