import { useEffect, useRef } from "react"

interface Opciones {
  enabled?: boolean
  /** Largo mínimo del código para considerarlo una lectura. */
  minLength?: number
  /** Tiempo máximo entre teclas: una pistola "teclea" mucho más rápido que una persona. */
  maxIntervaloMs?: number
}

function esEditable(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)
}

/**
 * Detecta lecturas de una pistola USB/Bluetooth o de una app de celular que actúa como teclado
 * (ej. "Barcode to PC"): envían el código como pulsaciones muy rápidas terminadas en Enter.
 *
 * - Con el foco fuera de campos de texto: captura la ráfaga y llama a `onScan`.
 * - Dentro de campos de texto no interviene (para no estorbar al escribir); el buscador
 *   del punto de venta resuelve el código con su propio Enter.
 */
export function useLectorCodigoBarras(
  onScan: (codigo: string) => void,
  { enabled = true, minLength = 3, maxIntervaloMs = 50 }: Opciones = {}
) {
  const onScanRef = useRef(onScan)
  useEffect(() => {
    onScanRef.current = onScan
  }, [onScan])

  useEffect(() => {
    if (!enabled) return
    let buffer = ""
    let ultimaTecla = 0

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || esEditable(e.target)) {
        buffer = ""
        return
      }

      const ahora = performance.now()
      const rapido = ahora - ultimaTecla <= maxIntervaloMs
      ultimaTecla = ahora

      if (e.key === "Enter") {
        if (rapido && buffer.length >= minLength) {
          e.preventDefault()
          onScanRef.current(buffer)
        }
        buffer = ""
        return
      }

      if (e.key.length !== 1) return
      buffer = rapido ? buffer + e.key : e.key
      // Evita que la ráfaga active atajos o haga scroll con la barra espaciadora.
      if (buffer.length > 1) e.preventDefault()
    }

    window.addEventListener("keydown", onKeyDown, true)
    return () => window.removeEventListener("keydown", onKeyDown, true)
  }, [enabled, minLength, maxIntervaloMs])
}
