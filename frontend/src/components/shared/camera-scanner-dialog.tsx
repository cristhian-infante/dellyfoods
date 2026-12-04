import { useEffect, useRef, useState } from "react"
import { CameraOffIcon } from "lucide-react"

import { OptionsSelect } from "@/components/shared/options-select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface CameraScannerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Se llama con cada código leído. */
  onDetected: (codigo: string) => void
  /** `true`: sigue escaneando (punto de venta). `false`: se cierra tras la primera lectura. */
  continuo?: boolean
  title?: string
}

/** Misma lectura repetida dentro de este tiempo se ignora (el código sigue frente a la cámara). */
const REPETICION_MS = 2000
const INTERVALO_MS = 200

/** Escanea códigos de barras con la cámara del celular, tablet o webcam. */
export function CameraScannerDialog({
  open,
  onOpenChange,
  onDetected,
  continuo = false,
  title = "Escanear código",
}: CameraScannerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Apunta la cámara al código de barras.{continuo ? " Puedes escanear varios seguidos." : ""}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <Escaner
            continuo={continuo}
            onDetected={(codigo) => {
              onDetected(codigo)
              if (!continuo) onOpenChange(false)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function mensajeError(err: unknown): string {
  const nombre = err instanceof DOMException ? err.name : ""
  if (nombre === "NotAllowedError") return "No se dio permiso para usar la cámara. Actívalo en el navegador e inténtalo de nuevo."
  if (nombre === "NotFoundError" || nombre === "OverconstrainedError") return "No se encontró ninguna cámara en este dispositivo."
  if (nombre === "NotReadableError") return "La cámara está siendo usada por otra aplicación."
  return "No se pudo iniciar la cámara."
}

function Escaner({ continuo, onDetected }: { continuo: boolean; onDetected: (codigo: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const onDetectedRef = useRef(onDetected)
  useEffect(() => {
    onDetectedRef.current = onDetected
  }, [onDetected])

  const soportado = window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia)
  const [error, setError] = useState<string | null>(null)
  const [camaras, setCamaras] = useState<MediaDeviceInfo[]>([])
  const [camaraId, setCamaraId] = useState("")
  const [ultimo, setUltimo] = useState<string | null>(null)

  useEffect(() => {
    if (!soportado) return
    let cancelado = false
    let stream: MediaStream | null = null
    let timer: number | undefined
    const recientes = new Map<string, number>()

    const iniciar = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: camaraId
            ? { deviceId: { exact: camaraId } }
            : { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        })
        if (cancelado) return
        const video = videoRef.current!
        video.srcObject = stream
        await video.play()

        // Los nombres de las cámaras solo están disponibles después de dar permiso.
        const dispositivos = await navigator.mediaDevices.enumerateDevices()
        if (!cancelado) setCamaras(dispositivos.filter((d) => d.kind === "videoinput"))

        const { crearDetector } = await import("@/lib/barcode")
        const detector = crearDetector()
        let ocupado = false

        timer = window.setInterval(async () => {
          if (ocupado || cancelado || video.readyState < 2) return
          ocupado = true
          try {
            const [codigo] = await detector.detect(video)
            const valor = codigo?.rawValue.trim()
            const ahora = Date.now()
            if (valor && ahora - (recientes.get(valor) ?? 0) > REPETICION_MS) {
              recientes.set(valor, ahora)
              navigator.vibrate?.(80)
              setUltimo(valor)
              onDetectedRef.current(valor)
            }
          } catch {
            // Un fotograma que no se pudo analizar: se intenta con el siguiente.
          } finally {
            ocupado = false
          }
        }, INTERVALO_MS)
      } catch (err) {
        if (!cancelado) setError(mensajeError(err))
      }
    }

    void iniciar()
    return () => {
      cancelado = true
      window.clearInterval(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [soportado, camaraId])

  if (!soportado || error) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-8 text-center">
        <CameraOffIcon className="size-6 text-muted-foreground" />
        <p className="text-sm">
          {error ??
            "La cámara solo funciona si el sistema se abre con HTTPS (o desde localhost). Abre el sistema con la dirección https:// o usa una pistola lectora."}
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-lg bg-black">
        <video ref={videoRef} className="aspect-video w-full object-cover" muted playsInline />
        {/* Guía de encuadre */}
        <div className="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-md border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
      </div>
      {camaras.length > 1 && (
        <OptionsSelect
          aria-label="Cámara"
          value={camaraId}
          onValueChange={setCamaraId}
          placeholder="Cámara predeterminada"
          options={camaras.map((c, i) => ({ value: c.deviceId, label: c.label || `Cámara ${i + 1}` }))}
        />
      )}
      {continuo && (
        <p className="text-center text-sm text-muted-foreground">
          {ultimo ? (
            <>
              Último código: <span className="font-mono font-medium text-foreground">{ultimo}</span>
            </>
          ) : (
            "Esperando código…"
          )}
        </p>
      )}
    </div>
  )
}
