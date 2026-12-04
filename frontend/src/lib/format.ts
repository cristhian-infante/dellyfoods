const moneyFormatter = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  minimumFractionDigits: 2,
})

const quantityFormatter = new Intl.NumberFormat("es-PE", {
  maximumFractionDigits: 3,
})

const dateTimeFormatter = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "short",
  timeStyle: "short",
})

/** S/ 12.50 */
export function formatMoney(value: number | null | undefined): string {
  return value == null ? "—" : moneyFormatter.format(value)
}

const costFormatter = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
})

/**
 * Costo unitario: hasta 4 decimales (como se guarda en BD), para que un pan de S/ 0.096
 * no se vea como S/ 0.10. S/ 42 → "S/ 42.00".
 */
export function formatCosto(value: number | null | undefined): string {
  return value == null ? "—" : costFormatter.format(value)
}

/** 12.5 → "12.5" (hasta 3 decimales, como se guarda en BD). */
export function formatQuantity(value: number | null | undefined): string {
  return value == null ? "—" : quantityFormatter.format(value)
}

export function formatDateTime(value: string | null | undefined): string {
  return value ? dateTimeFormatter.format(new Date(value)) : "—"
}
