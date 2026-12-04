import { useState } from "react"
import { SearchIcon } from "lucide-react"

import { Input } from "@/components/ui/input"
import { UNIDAD_LABEL } from "@/features/productos/constants"
import { useProductos } from "@/features/productos/hooks/use-productos"
import type { Producto } from "@/features/productos/types"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { formatCosto, formatQuantity } from "@/lib/format"
import { cn } from "@/lib/utils"

interface ProductoBuscadorProps {
  onSelect: (producto: Producto) => void
  placeholder: string
  /** true: solo lo que se produce/vende (producto terminado o ambos). */
  soloTerminados?: boolean
  /** Muestra el stock de esta sucursal. */
  sucursalId?: number
  /** Ids que ya están agregados (se ocultan). */
  excluir?: number[]
  className?: string
  autoFocus?: boolean
}

/** Campo de búsqueda con lista flotante de productos activos. */
export function ProductoBuscador({
  onSelect,
  placeholder,
  soloTerminados,
  sucursalId,
  excluir = [],
  className,
  autoFocus,
}: ProductoBuscadorProps) {
  const [texto, setTexto] = useState("")
  const q = useDebouncedValue(texto.trim(), 250)
  const resultados = useProductos({
    q: q || undefined,
    estado: "activos",
    vendible: soloTerminados || undefined,
    sucursal_id: sucursalId,
    per_page: 8,
  })
  const buscando = q !== texto.trim() || resultados.isPlaceholderData
  const lista = buscando ? [] : (resultados.data?.data ?? []).filter((p) => !excluir.includes(p.id))

  const elegir = (p: Producto) => {
    onSelect(p)
    setTexto("")
  }

  return (
    <div className={cn("relative", className)}>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setTexto("")
          if (e.key === "Enter") {
            e.preventDefault()
            if (lista.length === 1) elegir(lista[0])
          }
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="pl-8"
        autoFocus={autoFocus}
      />
      {texto.trim() !== "" && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-lg border bg-popover p-1 shadow-md">
          {lista.length === 0 ? (
            <p className="px-3 py-2 text-sm text-muted-foreground">
              {buscando || resultados.isFetching ? "Buscando…" : "Sin resultados."}
            </p>
          ) : (
            lista.map((p) => (
              <button
                key={p.id}
                type="button"
                className="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-accent"
                onClick={() => elegir(p)}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{p.nombre}</span>
                  <span className="text-xs text-muted-foreground">
                    {p.sku}
                    {sucursalId !== undefined && ` · stock ${formatQuantity(p.stock ?? 0)} ${UNIDAD_LABEL[p.unidad]}`}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">costo {formatCosto(p.precio_costo)}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
