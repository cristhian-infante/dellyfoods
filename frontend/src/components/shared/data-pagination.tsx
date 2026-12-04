import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

interface DataPaginationProps {
  page: number
  lastPage: number
  from: number | null
  to: number | null
  total: number
  onPageChange: (page: number) => void
  disabled?: boolean
}

/** Paginación simple para respuestas paginadas de Laravel. */
export function DataPagination({ page, lastPage, from, to, total, onPageChange, disabled }: DataPaginationProps) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
      <span>{total === 0 ? "Sin resultados" : `Mostrando ${from}–${to} de ${total}`}</span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || page <= 1}
          aria-label="Página anterior"
        >
          <ChevronLeftIcon />
        </Button>
        <span className="tabular-nums">
          {page} / {Math.max(lastPage, 1)}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || page >= lastPage}
          aria-label="Página siguiente"
        >
          <ChevronRightIcon />
        </Button>
      </div>
    </div>
  )
}
