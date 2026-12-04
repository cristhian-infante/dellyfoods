# Módulo Ventas + Caja

Flujo de venta en dos pasos: **el vendedor arma el pedido y el cajero lo cobra** emitiendo ticket, boleta o factura. Todo es local: los comprobantes no se envían a SUNAT.

## Decisiones de negocio

| Tema | Decisión |
|---|---|
| Flujo | El vendedor arma el pedido (no mueve stock ni caja). El cajero lo cobra: ahí se emite el comprobante, se descuenta stock y entra el dinero a caja. |
| Caja | **Una caja por sucursal y turno** (mañana / tarde). Índice único parcial `sesiones_caja_una_abierta_por_sucursal` (solo una `abierta` por sucursal). |
| Cierre | **Arqueo por cada método de pago** (efectivo, Yape/Plin, tarjeta, transferencia): sistema vs. contado y diferencia (`arqueos_caja`). |
| Stock | **No se vende sin stock.** Los pedidos por cobrar **reservan** su mercadería: al crear un pedido se valida contra el **disponible** = stock − lo que ya está en otros pedidos por cobrar de la sucursal (con bloqueo de filas para pedidos simultáneos). Mensaje: “Stock insuficiente de X: hay 16, pero 29 ya están en pedidos por cobrar (disponible 0).” El stock real se descuenta al cobrar; cancelar el pedido libera la reserva. En el POS cada producto muestra *Disponible N · M por cobrar* o *Agotado (en pedidos por cobrar)*; `/api/productos` con sucursal devuelve `stock_reservado` y `stock_disponible`. Si el stock bajó en el medio (merma, ajuste), el cobro falla y no consume correlativo. |
| Precios | Incluyen IGV (18 %). Por línea gravada: `igv = subtotal − subtotal / 1.18`. |
| Insumos | No se venden (`tipo = insumo` se rechaza; el POS usa `?vendible=1`). |

## Quién puede hacer qué

| Acción | Permiso | Roles (seeder) |
|---|---|---|
| Armar pedido | `ventas.crear_pedido` | gerente, supervisor, cajero, vendedor |
| Cobrar pedido | `ventas.cobrar` | gerente, supervisor, cajero |
| Abrir / cerrar caja | `caja.abrir` / `caja.cerrar` | gerente, cajero |
| Ver caja e historial de cajas | `caja.ver_sucursal` / `caja.ver_todas_sucursales` | gerente, supervisor, cajero |
| Anular venta pagada o cancelar cualquier pedido | `ventas.anular` | gerente, supervisor |
| Cancelar **su propio** pedido pendiente | `ventas.crear_pedido` | vendedor (y demás) |
| Completar código de operación (Yape, tarjeta…) | `ventas.actualizar_codigo_operacion` | gerente, supervisor, cajero |
| Buscar clientes al cobrar | `ventas.cobrar` o `clientes.gestionar` | — |

Quien tiene sucursal asignada opera solo en la suya (403 si toca otra). El gerente elige la sucursal (`sucursal_id`; en el frontend, el selector del encabezado → `?sucursal=`).

## Reglas del cobro (`CobrarVentaRequest` + `VentaService`)

- **Pagos**: de 1 a 4, la suma debe ser igual al total. Efectivo: `monto_recibido ≥ monto` y `vuelto = recibido − monto` (si no se envía, recibido = monto). Otros métodos: `codigo_operacion` opcional (se puede completar después).
- **Factura**: cliente con RUC válido (`^(10|15|17|20)\d{9}$`), razón social y dirección.
- **Boleta**: si el total es **mayor a S/ 700** exige documento del cliente. DNI = 8 dígitos.
- **Ticket**: sin cliente → `CLIENTES VARIOS`.
- El cliente con documento se registra o actualiza por (tipo, número) en `clientes`.
- Correlativo por serie (`series_comprobante`, bloqueado con `lockForUpdate`): `T001`, `B001`, `F001` → `F001-00000001`.
- Requiere **caja abierta** en la sucursal (error `caja`).

## Anulación

- **Pedido pendiente**: solo cambia a `anulada` (no tocó stock ni caja).
- **Venta pagada**: requiere caja abierta; devuelve el stock (entrada `anulacion_venta` en el kardex) y registra un **egreso** por cada pago en la caja actual. Motivo obligatorio (mín. 3 caracteres).

## API (todo bajo `auth:sanctum`)

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/caja/actual` | Caja abierta de la sucursal con `resumen` por método y movimientos, o `data: null` |
| POST | `/api/caja/abrir` | `{ turno, monto_inicial, observaciones?, sucursal_id? }` |
| POST | `/api/caja/{id}/cerrar` | `{ declarados: { efectivo, yape_plin, tarjeta, transferencia }, observaciones? }` |
| GET | `/api/caja/sesiones` | Historial paginado (`sucursal_id`, `per_page`) |
| GET | `/api/caja/sesiones/{id}` | Detalle con arqueos y movimientos |
| GET | `/api/ventas` | Filtros: `estado`, `tipo_comprobante`, `sucursal_id`, `sesion_caja_id`, `desde`, `hasta`, `q` (cliente, documento o `B001-23`), `mios=1`. Pendientes: más antiguo primero |
| GET | `/api/ventas/{id}` | Detalle con productos y pagos |
| POST | `/api/ventas` | Crear pedido `{ items: [{ producto_id, cantidad }], observaciones?, sucursal_id? }` |
| POST | `/api/ventas/{id}/cobrar` | `{ tipo_comprobante, cliente_doc_tipo?, cliente_doc_numero?, cliente_nombre?, cliente_direccion?, pagos: [...] }` |
| POST | `/api/ventas/{id}/anular` | `{ motivo }` |
| PATCH | `/api/pagos/{id}/codigo-operacion` | `{ codigo_operacion }` |
| GET/POST/PUT | `/api/clientes` | Búsqueda (`q`: documento exacto o nombre) y mantenimiento |

## Backend

- `app/Services/CajaService.php` — abrir, registrar movimiento, resumen por método, cerrar con arqueo.
- `app/Services/VentaService.php` — crear pedido, cobrar, anular, actualizar código de operación. Todo en `DB::transaction` con `lockForUpdate`.
- Migración `2026_12_03_120000_caja_por_turno_y_arqueos.php` — caja única por sucursal + tabla `arqueos_caja`.
- Tests: `tests/Feature/VentasCajaApiTest.php` (12 casos: caja única, IGV, cobro completo, pagos, stock, reserva de pedidos por cobrar, insumos, factura, boleta > 700, anulación, cancelación por vendedor, cierre con arqueo).

## Frontend

```
features/caja/
  api/caja-service.ts · hooks/use-caja.ts · schemas.ts · constants.ts · types.ts
  components/abrir-caja-card.tsx       Apertura (turno sugerido por la hora, fondo inicial)
  components/resumen-metodos.tsx      Saldo por método
  components/movimientos-caja-table.tsx
  components/cerrar-caja-dialog.tsx   Arqueo: sistema vs. contado, faltante/sobrante en vivo
  components/sesiones-caja-table.tsx · sesion-caja-sheet.tsx   Historial y detalle
  pages/caja-page.tsx                 Pestañas "Turno actual" / "Historial"

features/ventas/
  api/ventas-service.ts · hooks/use-ventas.ts · schemas.ts · constants.ts · types.ts
  components/nuevo-pedido.tsx         Punto de venta: catálogo con stock + carrito → "Enviar a caja"
  components/cola-cobro.tsx           Pedidos pendientes (se refresca cada 10 s); aviso si no hay caja
  components/cobro-dialog.tsx         Comprobante, cliente (autocompleta si ya existe), pagos divididos, vuelto
  components/historial-ventas.tsx     Búsqueda y filtros; "Solo mis pedidos" para el vendedor
  components/venta-detalle-sheet.tsx  Detalle, pagos, código de operación, anular/cancelar
  components/anular-venta-dialog.tsx
  pages/ventas-page.tsx               Pestañas según permisos (?tab=pedido|cobro|historial)

hooks/use-sucursal-trabajo.ts         Sucursal fija del usuario o la elegida por el gerente
components/shared/sucursal-picker.tsx Selector de sucursal (solo gerente)
hooks/use-ultimo-no-nulo.ts           Mantiene el contenido de diálogos durante la animación de cierre
lib/schemas.ts                        `decimal()` compartido por los formularios
```

Cobrar o anular invalida las cachés de ventas, caja y productos (el stock cambia).

Lector de códigos de barras e impresión: ver `06-lector-e-impresion.md`.
Compras a proveedores (egresos de caja por compras pagadas con efectivo de la caja): ver `07-modulo-compras.md`.

## Pendiente / ideas

- Movimientos manuales de caja (retiros, depósitos, gastos) — llegarán con el módulo Gastos.
- Vista móvil (al final, junto con el resto).
