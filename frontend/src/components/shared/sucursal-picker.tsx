import { OptionsSelect } from "@/components/shared/options-select"
import { useSucursalTrabajo } from "@/hooks/use-sucursal-trabajo"

/** Selector de sucursal para el gerente; no muestra nada a quien tiene sucursal fija. */
export function SucursalPicker() {
  const { accedeATodas, sucursales, sucursalId, setSucursalId } = useSucursalTrabajo()
  if (!accedeATodas) return null

  return (
    <OptionsSelect
      aria-label="Sucursal"
      className="w-56"
      value={sucursalId ? String(sucursalId) : ""}
      onValueChange={(v) => v && setSucursalId(Number(v))}
      options={sucursales.map((s) => ({ value: String(s.id), label: s.nombre }))}
      placeholder="Sucursal"
    />
  )
}
