# Modelo de Datos (Base de Datos) — Proyecto TIENDA

**Fecha:** 3 de diciembre de 2026
**Estado:** Migraciones rediseñadas, BD recreada con `migrate:fresh --seed` y verificada (login, `/auth/me` y `/productos/stock` responden 200).

---

## 1. Contexto del negocio

- Negocio con **producción propia** (embutidos, panes y tortas) y **reventa** (gaseosas, etc.).
- **Dos sucursales** (`SUC-01` Principal y `SUC-02` Secundaria), cada una con su stock, sus cajas y sus series de comprobantes.
- Se emiten **tickets, boletas y facturas** de forma **local** (impresas, sin envío a SUNAT por ahora).
- Flujo de venta: el **vendedor** crea el pedido → el **cajero** cobra y se emite el comprobante.
- Roles: `gerente_general`, `supervisor`, `cajero`, `vendedor` y `produccion` (Spatie Permission).

---

## 2. Convenciones aplicadas

| Regla | Detalle |
| :--- | :--- |
| **No se borra historial** | Las FK de documentos (ventas, compras, kardex, cajas, producción) usan `restrictOnDelete()`. Usuarios, productos y sucursales se **desactivan** con `activo = false`. Solo los detalles se borran en cascada con su cabecera (`detalle_ventas` → `ventas`). |
| **Montos** | `decimal(12,2)` en soles. Los precios de venta **incluyen IGV**. |
| **Cantidades** | `decimal(12,3)`, para venta por peso en balanza (ej. 0.375 kg). |
| **Costos y recetas** | `decimal(12,4)`, para insumos pequeños (ej. 0.0050 kg de pimienta). |
| **Valores fijos** | Columnas `string` en BD + **enums de PHP** en `app/Enums/` (fuente de verdad). Evita los `ENUM`/`CHECK` de PostgreSQL, que son difíciles de modificar. Validar con `Rule::enum(MetodoPago::class)`. |
| **Datos copiados** | La venta guarda el nombre/documento del cliente y la descripción/unidad del producto **al momento de emitir**, para que el comprobante no cambie si luego se edita el catálogo. |
| **Referencias a documentos** | `movimientos_inventario` y `movimientos_caja` usan `referencia_tipo` + `referencia_id` (con índice) para apuntar a la venta, compra, producción, traslado o gasto que los originó. |

---

## 3. Tablas por módulo

### 3.1. Seguridad y organización
| Tabla | Propósito |
| :--- | :--- |
| `sucursales` | Locales del negocio (`codigo` único). |
| `users` | Trabajadores. `sucursal_id` null = acceso a todas (gerente). `username` único para el login. |
| `roles`, `permissions`, `model_has_roles`, ... | Spatie Permission. |
| `personal_access_tokens` | Tokens de Sanctum. |

### 3.2. Catálogo e inventario
| Tabla | Propósito |
| :--- | :--- |
| `categorias` | Embutidos, Panadería, Pastelería, Bebidas, Insumos. |
| `productos` | Catálogo único. `tipo`: producto_terminado / insumo / ambos. `unidad`, `afectacion_igv`, `codigo_barras` opcional. |
| `stock_sucursales` | Saldo actual por (sucursal, producto). Único por par. |
| `movimientos_inventario` | **Kardex** inmutable: tipo, motivo, cantidad, saldo posterior, costo y documento origen. |
| `traslados` / `detalle_traslados` | Envío de mercadería entre sucursales (enviado → recibido), con cantidad enviada y recibida. |

> **Regla:** `stock_sucursales` solo se modifica junto con un registro en `movimientos_inventario`, dentro de la misma transacción.

### 3.3. Producción
| Tabla | Propósito |
| :--- | :--- |
| `recetas` / `detalle_recetas` | Fórmula de un producto terminado: rendimiento e insumos. |
| `producciones` | Orden de producción por turno y fecha (borrador → completada / anulada). |
| `detalle_producciones` | Qué se produjo y cuánto (con costo unitario calculado). |
| `consumos_produccion` | Insumos consumidos: cantidad **teórica** (según receta) vs **real**. |

Al completar una producción: salida de insumos (`produccion_consumo`) + entrada del producto terminado (`produccion_ingreso`) en el kardex. Detalle del flujo: `08-modulo-produccion.md`.

### 3.4. Ventas y comprobantes
| Tabla | Propósito |
| :--- | :--- |
| `clientes` | Clientes frecuentes y empresas (RUC, razón social, dirección para factura). |
| `series_comprobante` | Series por sucursal y tipo con su correlativo (`ultimo_numero`). |
| `ventas` | Cabecera: comprobante (tipo, serie, número), cliente copiado, importes (`op_gravada`, `op_exonerada`, `op_inafecta`, `igv`, `descuento`, `total`), estado y anulación. |
| `detalle_ventas` | Líneas con descripción, unidad, cantidad, precio (con IGV), afectación e IGV. |
| `pagos_venta` | Pagos de la venta (permite pago mixto), con monto recibido y vuelto en efectivo. |

- **Series sembradas:** `SUC-01` → `T001`, `B001`, `F001` · `SUC-02` → `T002`, `B002`, `F002`.
- **Número único:** índice `(tipo_comprobante, serie, numero)`. El pedido no tiene número hasta que se cobra.
- **Tomar el correlativo:** `lockForUpdate()` sobre la fila de `series_comprobante` e incrementar `ultimo_numero` dentro de la misma transacción que emite la venta (evita números duplicados entre cajas).
- **Anulación:** `estado = anulada` + `anulada_en`, `anulada_por`, `motivo_anulacion`, y reversa de stock (`anulacion_venta`).
- **IGV (18 %)** con precio que incluye impuesto: `valor = precio / 1.18`, `igv = precio - valor`.
- **SUNAT (futuro):** si se integra facturación electrónica, se agrega una tabla aparte (ej. `comprobantes_electronicos`: venta_id, estado, hash, xml, cdr) sin modificar `ventas`.

### 3.5. Caja
| Tabla | Propósito |
| :--- | :--- |
| `sesiones_caja` | Turno de caja: monto inicial, efectivo declarado vs sistema, diferencia, cierre. **Índice único parcial:** un usuario no puede tener dos cajas `abierta` en la misma sucursal. |
| `movimientos_caja` | Todo ingreso/egreso de dinero con método de pago y documento origen. |

### 3.6. Compras y gastos
| Tabla | Propósito |
| :--- | :--- |
| `proveedores` | Documento único por (tipo, número). |
| `compras` / `detalle_compras` | Comprobante del proveedor, `condicion_pago` (contado / crédito), `metodo_pago` (null si es a crédito), subtotal, IGV, total y estado. |
| `gastos` | Gastos operativos por categoría, con comprobante opcional. |

---

## 4. Enums de PHP (`backend/app/Enums/`)

| Enum | Valores |
| :--- | :--- |
| `TipoProducto` | producto_terminado, insumo, ambos |
| `UnidadMedida` | und, kg, g, lt, ml, saco, caja, paquete, docena |
| `AfectacionIgv` | gravado, exonerado, inafecto |
| `TipoDocumentoIdentidad` | dni, ruc, ce, pasaporte |
| `Turno` | manana, tarde |
| `TipoMovimientoInventario` | entrada, salida, ajuste |
| `MotivoMovimientoInventario` | inventario_inicial, compra, venta, anulacion_venta, produccion_consumo, produccion_ingreso, traslado_salida, traslado_ingreso, merma, ajuste_manual |
| `EstadoProduccion` | borrador, completada, anulada |
| `EstadoTraslado` | enviado, recibido, anulado |
| `EstadoSesionCaja` | abierta, cerrada |
| `TipoMovimientoCaja` | ingreso, egreso |
| `CategoriaMovimientoCaja` | apertura, venta, compra, gasto, planilla, deposito, retiro, ajuste |
| `MetodoPago` | efectivo, yape_plin, tarjeta, transferencia |
| `CondicionPago` | contado, credito |
| `TipoComprobanteVenta` | ticket, boleta, factura |
| `TipoComprobanteCompra` | boleta, factura, nota_venta, sin_comprobante |
| `EstadoVenta` | pendiente_cobro, pagada, anulada |
| `EstadoCompra` | registrada, anulada |
| `CategoriaGasto` | servicios, mantenimiento, limpieza, planilla, transporte, otros |

Todos incluyen `::values()` (trait `HasValues`).

---

## 5. Seeders (`php artisan migrate:fresh --seed`)

| Seeder | Contenido |
| :--- | :--- |
| `SucursalSeeder` | SUC-01 y SUC-02. |
| `SerieComprobanteSeeder` | T/B/F 001 y 002. |
| `RolesPermisosSeeder` | 5 roles y 22 permisos (incluye nuevos: `productos.gestionar`, `clientes.gestionar`, `traslados.gestionar`). Idempotente. |
| `UsuarioSeeder` | 7 trabajadores de prueba con su rol y sucursal (conservan su contraseña anterior). |
| `CategoriaSeeder` | 5 categorías. |
| `ProductoSeeder` | 5 productos de ejemplo. |

**Respaldo previo al rediseño:** `backend/storage/app/backups/tienda_v1_test_antes_rediseno_2026-12-03.dump`
(restaurar con `pg_restore -d <bd> <archivo>`).

---

## 6. Cambios respecto a la versión anterior

1. `onDelete('cascade')` → `restrictOnDelete()` en tablas de historial.
2. Cantidades a 3 decimales; costos y recetas a 4.
3. `enum` de BD → `string` + enums de PHP.
4. `down()` de `edit-users` ahora revierte todas sus columnas.
5. **Nuevas tablas:** `categorias`, `traslados`, `detalle_traslados`, `detalle_producciones`, `consumos_produccion`, `clientes`, `series_comprobante`.
6. `productos.categoria` (texto) → `categoria_id`; se agregan `codigo_barras`, `descripcion` y `afectacion_igv`.
7. `ventas`: serie/número asignados al cobrar, desglose de IGV, cliente vinculado + copia, datos de anulación.
8. `detalle_ventas`: descripción, unidad, afectación e IGV por línea.
9. `pagos_venta`: monto recibido y vuelto.
10. `compras`: condición de pago, serie, subtotal/IGV y estado; comprobante único por proveedor.
11. Índices por fecha y por documento de referencia para reportes.

---

## 7. Pendiente / próximos pasos

- Crear los **modelos Eloquent** restantes (hoy existen `User`, `Sucursal`, `Producto` y `Categoria`) con sus relaciones y casts a los enums.
- Implementar la lógica de negocio en **servicios** con `DB::transaction()` (venta, cobro, producción, traslado), nunca tocando `stock_sucursales` sin su movimiento de kardex.
- Cargar el **inventario inicial** (motivo `inventario_inicial`): el stock anterior no se conservó al recrear la BD.
- Opcional: tabla de **pedidos de tortas** (adelanto, fecha de entrega) si se toman encargos.
