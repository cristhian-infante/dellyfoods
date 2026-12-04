import { useState } from "react"
import axios from "axios"
import { toast } from "sonner"

import { OptionsSelect } from "@/components/shared/options-select"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { METODO_PAGO_OPTIONS } from "@/features/caja/constants"
import { useCajaActual } from "@/features/caja/hooks/use-caja"
import type { MetodoPago } from "@/features/caja/types"
import { hoyLocal } from "@/features/compras/constants"
import { CATEGORIA_GASTO_CORTA, CATEGORIA_GASTO_OPTIONS } from "@/features/gastos/constants"
import { useRegistrarGasto } from "@/features/gastos/hooks/use-gastos"
import type { CategoriaGasto } from "@/features/gastos/types"
import { formatMoney } from "@/lib/format"
import type { ApiErrorPayload } from "@/lib/http"
import { getApiErrorMessage } from "@/lib/http"

interface RegistrarGastoFormProps {
  /** Sucursal del gasto (la del usuario o la elegida por el gerente). */
  sucursalId?: number
  /** Solo el gerente la envía a la API. */
  sucursalParam?: number
}

/** Registro rápido de un gasto. En efectivo propone sacarlo de la caja abierta. */
export function RegistrarGastoForm({ sucursalId, sucursalParam }: RegistrarGastoFormProps) {
  const registrar = useRegistrarGasto()
  const caja = useCajaActual(sucursalParam, sucursalId !== undefined)

  const [categoria, setCategoria] = useState<CategoriaGasto | "">("")
  const [descripcion, setDescripcion] = useState("")
  const [monto, setMonto] = useState("")
  const [metodo, setMetodo] = useState<MetodoPago>("efectivo")
  const [desdeCaja, setDesdeCaja] = useState(true)
  const [fecha, setFecha] = useState(hoyLocal())
  const [comprobante, setComprobante] = useState("")
  const [errores, setErrores] = useState<Record<string, string>>({})

  const montoNum = Number(monto)
  const efectivoEnCaja = caja.data?.resumen?.efectivo?.saldo
  const hayCaja = Boolean(caja.data)
  const usaCaja = metodo === "efectivo" && desdeCaja
  const cajaInsuficiente = usaCaja && (!hayCaja || (efectivoEnCaja ?? 0) < montoNum)

  const limpiarError = (campo: string) =>
    setErrores((e) => {
      if (!(campo in e)) return e
      const resto = { ...e }
      delete resto[campo]
      return resto
    })

  const validar = (): boolean => {
    const e: Record<string, string> = {}
    if (!categoria) e.categoria = "Elige la categoría."
    if (descripcion.trim().length < 3) e.descripcion = "Describe el gasto (mínimo 3 caracteres)."
    if (!(montoNum > 0)) e.monto = "Ingresa un monto mayor a cero."
    if (!fecha) e.fecha_gasto = "Indica la fecha."
    else if (fecha > hoyLocal()) e.fecha_gasto = "La fecha no puede ser futura."
    setErrores(e)
    return Object.keys(e).length === 0
  }

  const guardar = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!validar() || !categoria) return
    try {
      const gasto = await registrar.mutateAsync({
        sucursal_id: sucursalParam,
        categoria,
        descripcion: descripcion.trim(),
        monto: montoNum,
        metodo_pago: metodo,
        pagado_desde_caja: usaCaja,
        fecha_gasto: fecha,
        numero_comprobante: comprobante.trim() || null,
      })
      toast.success(`Gasto registrado: ${formatMoney(gasto.monto)} en ${CATEGORIA_GASTO_CORTA[gasto.categoria]}.`, {
        description: gasto.pagado_desde_caja ? "Se descontó del efectivo de la caja." : undefined,
      })
      setDescripcion("")
      setMonto("")
      setComprobante("")
      setFecha(hoyLocal())
      setErrores({})
    } catch (err) {
      const apiErrors =
        axios.isAxiosError<ApiErrorPayload>(err) && err.response?.status === 422 ? err.response.data?.errors : null
      if (apiErrors) setErrores(Object.fromEntries(Object.entries(apiErrors).map(([k, v]) => [k, v[0]])))
      toast.error(getApiErrorMessage(err, "No se pudo registrar el gasto.", ["caja", "pagado_desde_caja", "sucursal_id"]))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Registrar gasto</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={guardar} className="flex flex-col gap-4" noValidate>
          <Field data-invalid={!!errores.categoria || undefined}>
            <FieldLabel htmlFor="gasto-categoria">Categoría</FieldLabel>
            <OptionsSelect
              id="gasto-categoria"
              value={categoria}
              placeholder="Elige la categoría"
              invalid={!!errores.categoria}
              onValueChange={(v) => {
                setCategoria(v as CategoriaGasto | "")
                limpiarError("categoria")
              }}
              options={CATEGORIA_GASTO_OPTIONS}
            />
            <FieldError>{errores.categoria}</FieldError>
          </Field>

          <Field data-invalid={!!errores.descripcion || undefined}>
            <FieldLabel htmlFor="gasto-descripcion">Descripción</FieldLabel>
            <Input
              id="gasto-descripcion"
              value={descripcion}
              onChange={(e) => {
                setDescripcion(e.target.value)
                limpiarError("descripcion")
              }}
              placeholder="Ej. Recibo de luz noviembre"
              maxLength={255}
              aria-invalid={!!errores.descripcion}
            />
            <FieldError>{errores.descripcion}</FieldError>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field data-invalid={!!errores.monto || undefined}>
              <FieldLabel htmlFor="gasto-monto">Monto (S/)</FieldLabel>
              <Input
                id="gasto-monto"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={monto}
                onChange={(e) => {
                  setMonto(e.target.value)
                  limpiarError("monto")
                }}
                aria-invalid={!!errores.monto}
                className="tabular-nums"
              />
              <FieldError>{errores.monto}</FieldError>
            </Field>
            <Field data-invalid={!!errores.fecha_gasto || undefined}>
              <FieldLabel htmlFor="gasto-fecha">Fecha</FieldLabel>
              <Input
                id="gasto-fecha"
                type="date"
                value={fecha}
                max={hoyLocal()}
                onChange={(e) => {
                  setFecha(e.target.value)
                  limpiarError("fecha_gasto")
                }}
                aria-invalid={!!errores.fecha_gasto}
              />
              <FieldError>{errores.fecha_gasto}</FieldError>
            </Field>
          </div>

          <Field>
            <FieldLabel htmlFor="gasto-metodo">Se pagó con</FieldLabel>
            <OptionsSelect
              id="gasto-metodo"
              value={metodo}
              onValueChange={(v) => setMetodo((v || "efectivo") as MetodoPago)}
              options={METODO_PAGO_OPTIONS}
            />
          </Field>

          {metodo === "efectivo" && (
            <div className="flex items-start justify-between gap-3 rounded-lg border p-3">
              <div className="flex flex-col gap-0.5">
                <label htmlFor="gasto-desde-caja" className="text-sm font-medium">
                  Dinero de la caja
                </label>
                <p className="text-xs text-muted-foreground">
                  {hayCaja
                    ? `Sale de la caja abierta (hay ${formatMoney(efectivoEnCaja)} en efectivo).`
                    : "No hay caja abierta en esta sucursal."}
                </p>
                {cajaInsuficiente && (
                  <p className="text-xs text-destructive">
                    {hayCaja ? "No alcanza el efectivo de la caja." : "Abre la caja o desmarca esta opción."}
                  </p>
                )}
                {errores.pagado_desde_caja && <p className="text-xs text-destructive">{errores.pagado_desde_caja}</p>}
                {errores.caja && <p className="text-xs text-destructive">{errores.caja}</p>}
              </div>
              <Switch id="gasto-desde-caja" checked={desdeCaja} onCheckedChange={setDesdeCaja} />
            </div>
          )}

          <Field data-invalid={!!errores.numero_comprobante || undefined}>
            <FieldLabel htmlFor="gasto-comprobante">N° de recibo o comprobante (opcional)</FieldLabel>
            <Input
              id="gasto-comprobante"
              value={comprobante}
              onChange={(e) => setComprobante(e.target.value)}
              maxLength={30}
            />
            <FieldError>{errores.numero_comprobante}</FieldError>
          </Field>

          <Button type="submit" disabled={registrar.isPending || cajaInsuficiente}>
            {registrar.isPending ? "Guardando…" : montoNum > 0 ? `Registrar gasto de ${formatMoney(montoNum)}` : "Registrar gasto"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
