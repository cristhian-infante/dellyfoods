import { METODO_PAGO_LABEL } from "@/features/caja/constants"
import type { Empresa } from "@/features/configuracion/types"
import { TIPO_DOCUMENTO_LABEL } from "@/features/ventas/constants"
import { montoEnLetras } from "@/features/ventas/lib/monto-en-letras"
import type { TipoComprobante, Venta } from "@/features/ventas/types"

const TITULO: Record<TipoComprobante, string> = {
  ticket: "TICKET DE VENTA",
  boleta: "BOLETA DE VENTA",
  factura: "FACTURA",
}

const fechaHora = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
})

const num = (valor: number) => valor.toFixed(2)
const cantidad = (valor: number) => (Number.isInteger(valor) ? String(valor) : valor.toFixed(3).replace(/0+$/, ""))

/** Escapa texto que viene de la BD (nombres de clientes, productos…) antes de meterlo en HTML. */
function esc(texto: string | null | undefined): string {
  return (texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
}

const fila = (etiqueta: string, valor: string, clase = "") =>
  `<div class="fila ${clase}"><span>${etiqueta}</span><span>${valor}</span></div>`

/** HTML del comprobante para impresora térmica de 80 mm (área imprimible ≈ 72 mm). */
export function comprobanteHtml(venta: Venta, empresa: Empresa): string {
  const direccion = venta.sucursal?.direccion || empresa.direccion_fiscal
  const telefono = venta.sucursal?.telefono || empresa.telefono
  const cliente = venta.cliente
  const conCliente = venta.tipo_comprobante !== "ticket" || Boolean(cliente.doc_numero)

  const items = (venta.detalles ?? [])
    .map(
      (d) => `
      <tr><td colspan="3" class="desc">${esc(d.descripcion)}</td></tr>
      <tr><td>${cantidad(d.cantidad)} x ${num(d.precio_unitario)}</td><td></td><td class="der">${num(d.subtotal)}</td></tr>`
    )
    .join("")

  const pagos = (venta.pagos ?? [])
    .map((p) => {
      let html = fila(esc(METODO_PAGO_LABEL[p.metodo_pago]), num(p.monto))
      if (p.metodo_pago === "efectivo" && p.monto_recibido !== null && p.vuelto > 0) {
        html += fila("&nbsp;&nbsp;Recibido", num(p.monto_recibido), "peq") + fila("&nbsp;&nbsp;Vuelto", num(p.vuelto), "peq")
      }
      if (p.codigo_operacion) html += fila("&nbsp;&nbsp;N° operación", esc(p.codigo_operacion), "peq")
      return html
    })
    .join("")

  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>${esc(venta.comprobante ?? `Pedido ${venta.id}`)}</title>
<style>
  @page { size: 80mm auto; margin: 0; }
  * { box-sizing: border-box; }
  body { width: 72mm; margin: 0 auto; padding: 3mm 0 6mm; font: 12px/1.35 Arial, Helvetica, sans-serif; color: #000; }
  .centro { text-align: center; } .der { text-align: right; } .neg { font-weight: bold; }
  .peq { font-size: 11px; } .grande { font-size: 15px; }
  hr { border: 0; border-top: 1px dashed #000; margin: 5px 0; }
  .fila { display: flex; justify-content: space-between; gap: 6px; }
  .fila span:first-child { flex: 1; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 0; vertical-align: top; } td.desc { padding-top: 3px; }
  .anulado { margin: 6px 0; padding: 4px; border: 2px solid #000; text-align: center; font-size: 16px; font-weight: bold; letter-spacing: 3px; }
</style></head>
<body>
  <div class="centro">
    <div class="grande neg">${esc(empresa.nombre_comercial || empresa.razon_social)}</div>
    ${empresa.nombre_comercial ? `<div>${esc(empresa.razon_social)}</div>` : ""}
    <div>RUC ${esc(empresa.ruc)}</div>
    ${direccion ? `<div class="peq">${esc(direccion)}</div>` : ""}
    ${telefono ? `<div class="peq">Tel. ${esc(telefono)}</div>` : ""}
  </div>
  <hr>
  <div class="centro neg">${TITULO[venta.tipo_comprobante]}</div>
  <div class="centro neg grande">${esc(venta.comprobante)}</div>
  ${venta.estado === "anulada" ? `<div class="anulado">ANULADO</div>` : ""}
  <hr>
  ${fila("Fecha", fechaHora.format(new Date(venta.emitida_en ?? venta.creada_en ?? Date.now())))}
  ${venta.cajero ? fila("Cajero", esc(venta.cajero)) : ""}
  ${venta.vendedor ? fila("Vendedor", esc(venta.vendedor)) : ""}
  ${
    conCliente
      ? `<hr>
  <div>${venta.tipo_comprobante === "factura" ? "Razón social" : "Cliente"}: ${esc(cliente.nombre)}</div>
  ${cliente.doc_numero ? `<div>${cliente.doc_tipo ? TIPO_DOCUMENTO_LABEL[cliente.doc_tipo] : "Doc."}: ${esc(cliente.doc_numero)}</div>` : ""}
  ${cliente.direccion ? `<div class="peq">Dirección: ${esc(cliente.direccion)}</div>` : ""}`
      : ""
  }
  <hr>
  <table>
    <tr class="neg"><td>Descripción</td><td></td><td class="der">Importe</td></tr>
    ${items}
  </table>
  <hr>
  ${venta.op_gravada > 0 ? fila("Op. gravada", num(venta.op_gravada)) : ""}
  ${venta.op_exonerada > 0 ? fila("Op. exonerada", num(venta.op_exonerada)) : ""}
  ${venta.op_inafecta > 0 ? fila("Op. inafecta", num(venta.op_inafecta)) : ""}
  ${venta.descuento > 0 ? fila("Descuento", num(venta.descuento)) : ""}
  ${fila("IGV (18%)", num(venta.igv))}
  ${fila("TOTAL S/", num(venta.total), "neg grande")}
  <div class="peq">SON: ${montoEnLetras(venta.total)}</div>
  <hr>
  ${pagos}
  ${empresa.mensaje_comprobante ? `<hr><div class="centro">${esc(empresa.mensaje_comprobante)}</div>` : ""}
</body></html>`
}

/**
 * Imprime HTML en un iframe oculto (no abre pestañas ni lo bloquea el bloqueador de ventanas).
 * El navegador muestra su diálogo de impresión; con Chrome en modo `--kiosk-printing`
 * imprime directo en la impresora predeterminada.
 */
export function imprimirHtml(html: string) {
  const iframe = document.createElement("iframe")
  iframe.setAttribute("aria-hidden", "true")
  Object.assign(iframe.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" })

  iframe.onload = () => {
    const ventana = iframe.contentWindow
    if (!ventana) return
    const limpiar = () => setTimeout(() => iframe.remove(), 500)
    ventana.addEventListener("afterprint", limpiar, { once: true })
    // Respaldo por si el navegador no emite `afterprint`.
    setTimeout(() => iframe.isConnected && iframe.remove(), 60_000)
    ventana.focus()
    ventana.print()
  }
  iframe.srcdoc = html
  document.body.appendChild(iframe)
}

export function imprimirComprobante(venta: Venta, empresa: Empresa) {
  imprimirHtml(comprobanteHtml(venta, empresa))
}
