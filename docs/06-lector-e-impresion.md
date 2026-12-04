# Lector de códigos de barras e impresión de comprobantes

## Lector de códigos de barras

Funciona de dos formas, sin configurar nada:

| Lector | Cómo funciona |
|---|---|
| **Pistola USB/Bluetooth** | Se comporta como un teclado: "escribe" el código muy rápido y pulsa Enter. `useLectorCodigoBarras` escucha el teclado en toda la página (fuera de los campos de texto): si llegan ≥ 3 teclas con ≤ 50 ms entre ellas y un Enter, es un escaneo. Si el foco está en el buscador del POS, el Enter del buscador también agrega el producto. |
| **Cámara del celular / webcam** | Botón **Escanear** del POS (modo continuo: escanear varios seguidos) o el ícono junto al campo *Código de barras* del producto. Usa `BarcodeDetector` (polyfill `barcode-detector` + `zxing-wasm`, el `.wasm` se sirve desde el propio frontend, no desde internet). |

Formatos: EAN-13, EAN-8, UPC-A/E, Code 128, Code 39, ITF y QR.

Backend: `GET /api/productos/codigo/{codigo}` busca por **código de barras exacto o SKU** (sin distinguir mayúsculas) entre productos activos e incluye el stock de la sucursal. 404 si no existe. Los insumos no se pueden vender (el POS avisa).

### Usar el celular como lector

Los navegadores solo dan acceso a la cámara en **HTTPS** (o en `localhost`). Para usar un celular en la red del local:

```bash
cd frontend
npm run dev:lan
```

- Sirve el frontend por `https://<IP-de-la-PC>:5173` con un certificado autofirmado (`@vitejs/plugin-basic-ssl`). La URL aparece como *Network* en la consola.
- En el celular, abrir esa URL y aceptar la advertencia del certificado ("Avanzado → continuar").
- Las llamadas a `/api` se reenvían a `http://localhost:8000` (proxy de Vite, `.env.lan` → `VITE_API_URL=/api`), así que no hace falta tocar CORS. El backend (`php artisan serve`) debe estar corriendo en la PC.
- La PC y el celular deben estar en la misma red Wi-Fi; si no carga, permitir el puerto 5173 en el Firewall de Windows.
- Limitación: las imágenes de productos usan URLs `http://localhost:8000/storage/...` y no se ven en el celular en este modo (no afecta el escaneo ni las ventas).

## Impresión del comprobante (térmica 80 mm)

- Al **cobrar**, se abre automáticamente la impresión del comprobante. El aviso de éxito tiene el botón **Reimprimir**.
- Desde **Ventas → Historial → detalle** se puede reimprimir cualquier venta pagada o anulada (la anulada sale con el sello ANULADO).
- **Configuración → General**: datos de la empresa (RUC, razón social, nombre comercial, dirección, teléfono, mensaje al pie) y botón **Imprimir ticket de prueba** (usa lo que está en pantalla, aunque no se haya guardado).
- **Configuración → General → Sucursales**: nombre, dirección y teléfono de cada local (`PUT /api/sucursales/{id}`, permiso `configuracion.gestionar`; el código es fijo). El comprobante imprime la dirección/teléfono de la sucursal donde se vendió; si están vacíos, usa los de la empresa.

Contenido: empresa y sucursal, tipo y número (TICKET DE VENTA / BOLETA DE VENTA / FACTURA), fecha, cajero, vendedor, cliente (si es boleta/factura o se identificó), detalle, op. gravada/exonerada/inafecta, IGV, total, monto en letras ("SON: …"), pagos con recibido/vuelto/N° operación.

> No dice "electrónica" ni lleva QR de SUNAT: el sistema es local y no envía comprobantes a SUNAT.

### Cómo se imprime

`imprimirHtml()` arma el HTML en un `iframe` oculto y llama a `print()` (no abre pestañas ni lo frena el bloqueador de ventanas). CSS: `@page { size: 80mm auto; margin: 0 }`, ancho útil 72 mm.

**Configurar la PC de caja (una vez):**

1. Instalar el driver de la ticketera y dejarla como **impresora predeterminada** (papel 80 mm / "Roll paper 80 x 297 mm" o similar).
2. En el diálogo de impresión de Chrome: Márgenes **Ninguno**, desactivar **Encabezados y pies de página**. Chrome recuerda la elección.
3. Opcional, para imprimir **sin diálogo**: crear un acceso directo de Chrome con
   `"C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk-printing http://localhost:5173`
   (cerrar todas las ventanas de Chrome antes de abrirlo). Imprime directo en la predeterminada.

## Archivos

```
backend
  app/Models/Empresa.php, EmpresaController, EmpresaRequest      GET /empresa, PUT /empresa (configuracion.gestionar)
  ProductoController@porCodigo                                    GET /productos/codigo/{codigo}
  tests/Feature/EmpresaYCodigoApiTest.php

frontend/src
  lib/barcode.ts                                   BarcodeDetector + wasm local
  hooks/use-lector-codigo-barras.ts                Pistola (teclado)
  components/shared/camera-scanner-dialog.tsx      Cámara (elige cámara si hay varias)
  features/configuracion/components/empresa-form.tsx
  features/ventas/lib/imprimir-comprobante.ts      HTML del ticket + impresión
  features/ventas/lib/monto-en-letras.ts
  features/ventas/hooks/use-imprimir-comprobante.ts
vite.config.ts + .env.lan                          Modo `npm run dev:lan` (HTTPS + proxy /api)
```
