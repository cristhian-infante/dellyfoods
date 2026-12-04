/**
 * Lector de códigos de barras por cámara (API estándar BarcodeDetector vía zxing-wasm).
 * El .wasm se sirve desde la propia app (no depende de un CDN: funciona sin internet).
 * Este módulo se carga con import() solo cuando se abre la cámara.
 */
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url"
import { BarcodeDetector, prepareZXingModule, type BarcodeFormat } from "barcode-detector/ponyfill"

prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? wasmUrl : prefix + path),
  },
})

/** Formatos habituales en productos de tienda (EAN/UPC), etiquetas propias (Code 128/39) y QR. */
const FORMATOS: BarcodeFormat[] = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf", "qr_code"]

export function crearDetector() {
  return new BarcodeDetector({ formats: FORMATOS })
}
