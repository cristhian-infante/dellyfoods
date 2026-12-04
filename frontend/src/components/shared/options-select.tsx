import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

export interface SelectOption {
  value: string
  label: string
}

interface OptionsSelectProps {
  id?: string
  value: string
  onValueChange: (value: string) => void
  options: readonly SelectOption[]
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  className?: string
  "aria-label"?: string
}

/**
 * Select de opciones planas (valor string → etiqueta).
 * Le pasa `items` a base-ui para que el trigger muestre la etiqueta y no el valor crudo.
 * Usa "" como "sin selección".
 */
export function OptionsSelect({
  id,
  value,
  onValueChange,
  options,
  placeholder = "Seleccionar",
  disabled,
  invalid,
  className,
  "aria-label": ariaLabel,
}: OptionsSelectProps) {
  return (
    <Select
      items={options}
      value={value === "" ? null : value}
      onValueChange={(next) => onValueChange(next == null ? "" : String(next))}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        className={cn("w-full", className)}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
