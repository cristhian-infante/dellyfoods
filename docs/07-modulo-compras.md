# Módulo Compras y Proveedores

Registra la mercadería e insumos que llegan de los proveedores. Cada compra **suma el stock** de la sucursal, deja el movimiento en el kardex y **actualiza el costo** del producto.

Permiso: `compras.gestionar` (gerente general y supervisor). El supervisor opera solo en su sucursal; el gerente elige la sucursal con el selector de la página (`?sucursal=`).

## Proveedores (`/proveedores`)

- Nombre (se guarda en mayúsculas), RUC/DNI opcional (único por tipo de documento), teléfono, correo, dirección, contacto.
- Se **desactivan**, no se eliminan (tienen compras asociadas). Los inactivos no aparecen al registrar una compra.
- La columna *Compras* lleva al historial filtrado por ese proveedor (`/compras?tab=historial&proveedor=ID`).
- También se crean al vuelo desde *Nueva compra* (botón **+** junto al proveedor).

## Nueva compra

| Sección | Detalle |
|---|---|
| **Comprobante** | Proveedor, tipo (factura, boleta, nota de venta, sin comprobante), fecha (no futura), serie y número. Factura y boleta exigen proveedor y número. Un mismo comprobante (proveedor + tipo + serie + número) no se puede registrar dos veces, salvo que el anterior esté anulado. |
| **Productos** | Buscador por nombre/SKU/código, **Enter**, pistola o cámara (igual que el POS). Se pueden comprar productos e insumos activos. Cantidad y **costo unitario con IGV incluido**; el costo propone el último costo del producto. |
| **Pago** | **Contado**: método (efectivo, Yape, Plin, tarjeta, transferencia). Con efectivo aparece **“Dinero de la caja”** (activado por defecto): registra un egreso en la caja abierta de la sucursal y exige que haya efectivo suficiente. Desactivado = se pagó con dinero de fuera de la caja. **Crédito**: fecha de vencimiento opcional; queda *por pagar*. |
| **Totales** | Total = Σ cantidad × costo. Solo en **factura** se separa el IGV: por cada producto gravado, IGV = subtotal − subtotal / 1.18. En boleta/nota/sin comprobante el IGV es 0. |

Al registrar (`CompraService::registrar`, en una transacción):

1. Por cada línea: detalle, **entrada** al kardex (motivo `compra`, con costo) y `precio_costo` del producto = costo de esta compra (**último costo**).
2. Si se pagó con dinero de la caja: egreso en caja, categoría *Compra*, descripción “Compra F001-123 · PROVEEDOR”.

## Historial

- Filtros: búsqueda (proveedor, RUC, comprobante), proveedor, estado (registrada/anulada) y **Solo por pagar**.
- Aviso con el total de compras a crédito por pagar y cuántas están **vencidas** (vencimiento anterior a hoy).
- Detalle (clic en la fila): productos, totales, quién registró/pagó/anuló.
  - **Marcar como pagada** (solo crédito pendiente): método de pago y, si es efectivo, opción de sacarlo de la caja abierta. Se paga el total de una vez (no hay pagos parciales).
  - **Anular** (con motivo): saca del stock lo que entró (motivo `anulacion_compra`) y, si el dinero salió de la caja, registra el ingreso de vuelta en la caja abierta. **No se puede anular** si ya se vendió/usó parte de lo comprado y el stock no alcanza. El costo del producto no se revierte.

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/proveedores` | `q`, `estado` (activos/inactivos/todos), `per_page`. Incluye `compras_count`. |
| POST | `/api/proveedores` | Crear. |
| PUT | `/api/proveedores/{id}` | Editar. |
| PATCH | `/api/proveedores/{id}/estado` | `{ activo }` |
| GET | `/api/compras` | `sucursal_id`, `proveedor_id`, `estado`, `por_pagar`, `desde`, `hasta`, `q`, `per_page`. Devuelve además `resumen { por_pagar_cantidad, por_pagar_total, vencidas_cantidad }`. |
| GET | `/api/compras/{id}` | Con detalles. |
| POST | `/api/compras` | Registrar (el gerente debe enviar `sucursal_id`). |
| POST | `/api/compras/{id}/pagar` | `{ metodo_pago, pagado_desde_caja }` |
| POST | `/api/compras/{id}/anular` | `{ motivo }` |

Una compra de otra sucursal responde 403 para quien no es gerente.

## Datos

- `compras`: además de los campos base, `fecha_vencimiento`, `pagado_desde_caja`, `pagada_en`/`pagada_por`, `anulada_en`/`anulada_por`/`motivo_anulacion` (migración `2026_12_04_100000_compras_credito_y_anulacion`). Índice único parcial `compras_comprobante_unico` sobre (proveedor, tipo, serie, número) **solo para las registradas**.
- `detalle_compras.costo_unitario` (4 decimales) incluye IGV.
- Seeder `ProveedorSeeder`: tres proveedores de ejemplo.

## Archivos

- Backend: `CompraService`, `CompraController`, `ProveedorController`, `CompraRequest`, `ProveedorRequest`, `CompraResource`, `ProveedorResource`; tests en `tests/Feature/ComprasApiTest.php`.
- Frontend: `features/proveedores/*` y `features/compras/*` (`nueva-compra`, `historial-compras`, `compra-detalle-sheet`, `estado-pago-badge`, `pages/compras-page`).

Producción (consume insumos comprados y actualiza el costo de lo producido): ver `08-modulo-produccion.md`.
