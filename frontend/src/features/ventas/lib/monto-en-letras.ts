const UNIDADES = ["", "UNO", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE"]
const DIEZ_A_DIECINUEVE = [
  "DIEZ", "ONCE", "DOCE", "TRECE", "CATORCE", "QUINCE", "DIECISÉIS", "DIECISIETE", "DIECIOCHO", "DIECINUEVE",
]
const VEINTI = [
  "VEINTE", "VEINTIUNO", "VEINTIDÓS", "VEINTITRÉS", "VEINTICUATRO",
  "VEINTICINCO", "VEINTISÉIS", "VEINTISIETE", "VEINTIOCHO", "VEINTINUEVE",
]
const DECENAS = ["", "", "", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"]
const CENTENAS = [
  "", "CIENTO", "DOSCIENTOS", "TRESCIENTOS", "CUATROCIENTOS",
  "QUINIENTOS", "SEISCIENTOS", "SETECIENTOS", "OCHOCIENTOS", "NOVECIENTOS",
]

function menorQueCien(n: number): string {
  if (n < 10) return UNIDADES[n]
  if (n < 20) return DIEZ_A_DIECINUEVE[n - 10]
  if (n < 30) return VEINTI[n - 20]
  const unidad = n % 10
  return DECENAS[Math.floor(n / 10)] + (unidad ? ` Y ${UNIDADES[unidad]}` : "")
}

function menorQueMil(n: number): string {
  if (n === 100) return "CIEN"
  const centena = Math.floor(n / 100)
  const resto = n % 100
  return [CENTENAS[centena], menorQueCien(resto)].filter(Boolean).join(" ")
}

/** "VEINTIUNO" → "VEINTIÚN", "UNO" → "UN" delante de MIL / MILLONES. */
function apocope(texto: string): string {
  return texto.replace(/VEINTIUNO$/, "VEINTIÚN").replace(/UNO$/, "UN")
}

/** Entero a palabras en español (hasta 999 999 999). */
export function numeroEnLetras(n: number): string {
  if (n === 0) return "CERO"
  const millones = Math.floor(n / 1_000_000)
  const miles = Math.floor((n % 1_000_000) / 1000)
  const resto = n % 1000
  const partes: string[] = []

  if (millones) partes.push(millones === 1 ? "UN MILLÓN" : `${apocope(numeroEnLetras(millones))} MILLONES`)
  if (miles) partes.push(miles === 1 ? "MIL" : `${apocope(menorQueMil(miles))} MIL`)
  if (resto) partes.push(menorQueMil(resto))
  return partes.join(" ")
}

/** 153.5 → "CIENTO CINCUENTA Y TRES CON 50/100 SOLES" (formato de los comprobantes). */
export function montoEnLetras(monto: number): string {
  const centimosTotales = Math.round(monto * 100)
  const enteros = Math.floor(centimosTotales / 100)
  const centimos = String(centimosTotales % 100).padStart(2, "0")
  return `${numeroEnLetras(enteros)} CON ${centimos}/100 SOLES`
}
