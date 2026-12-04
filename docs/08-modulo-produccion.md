# Módulo Producción

Órdenes de producción por turno y recetas. Una orden se **planifica como borrador** (no mueve stock) y al terminar se **completa** con lo realmente producido y los insumos realmente usados: ahí se descuentan los insumos, entra el producto terminado y su costo se actualiza.

Permiso: `produccion.gestionar` (gerente general, supervisor y rol producción). Cada uno opera en su sucursal; el gerente elige la sucursal con el selector de la página. Las recetas son las mismas para todas las sucursales.

## Recetas (`/produccion?tab=recetas`)

- Producto que se produce (producto terminado o *ambos*), nombre, **rinde** (cuántas unidades salen) e insumos con su cantidad. Si el insumo tiene **contenido por unidad** (ej. 1 saco = 50 kg, ver `04-modulo-productos.md`) la cantidad se escribe y se muestra **en kg** (1 kg de harina) junto al costo por kg; si no, en la unidad del insumo. La API sigue guardando la unidad del insumo (0.02 saco).
- Un producto puede tener varias recetas (ej. tamaños). Se desactivan, no se eliminan.
- **Costo estimado por unidad** = Σ (cantidad × costo actual del insumo) / rinde.
- Editar una receta no cambia las producciones ya registradas (cada una guarda su consumo).
- Recetas de ejemplo (`RecetaSeeder`): *Pan francés (1 saco)* rinde 1500 und con 1 saco de harina; *Torta tres leches* rinde 1 und con 0.02 saco de harina y 0.25 caja de leche.

## Órdenes (`/produccion`)

1. **Nueva orden**: fecha, turno (mañana/tarde, sugerido por la hora) y productos a producir.
   - Si el producto tiene receta, se elige (la primera por defecto) y se proponen sus insumos con la cantidad **según receta** = cantidad del insumo × cantidad a producir / rinde.
   - La receta es **opcional**: “Sin receta” permite agregar los insumos a mano o ninguno (solo suma el producto).
   - Con contenido, **según receta** y **usado** van en kg (150 panes → “5 kg”, debajo “0.1 saco”); la columna **En stock** muestra “4 sacos + 45 kg” y cuánto **quedará** tras la orden (“quedarán 4 sacos + 40 kg”), o en rojo “faltan 55 kg”.
   - Cada insumo tiene su cantidad **usada (real)**, que sigue a la de receta hasta que el usuario la cambia. Se pueden agregar insumos extra.
2. **Guardar borrador**: queda pendiente (aviso “orden(es) en borrador sin completar”). Se puede editar o descartar.
3. **Completar producción** (con confirmación que resume lo que entra y lo que se descuenta):
   - Si algún insumo no alcanza, **no se completa** y se indican todos los faltantes: “No alcanzan los insumos: Leche (hay 2, se necesita 2.5).”
   - No se completa con fecha futura.
   - Kardex: salida `produccion_consumo` por cada insumo usado y entrada `produccion_ingreso` del producto.
   - **Costo unitario** = Σ (real × costo del insumo) / cantidad producida; queda en la orden y pasa a ser el `precio_costo` del producto (**último costo**). Sin insumos no se calcula ni cambia el costo.
4. **Detalle de una completada**: teórico vs usado y la **diferencia** por insumo (rojo = se usó más de lo que indica la receta).
5. **Anular**:
   - Borrador → se descarta (no mueve nada).
   - Completada → sale el producto y vuelven los insumos (motivo `anulacion_produccion`). **No se puede** si ya se vendió parte de lo producido. El costo del producto no se revierte.

Los costos unitarios se muestran con hasta 4 decimales (`formatCosto`), p. ej. pan a S/ 0.096.

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/recetas` | `q`, `producto_id`, `estado` (activos/inactivos/todos), `per_page`. Incluye insumos y `costo_unitario_estimado`. |
| POST / PUT | `/api/recetas`, `/api/recetas/{id}` | `{ producto_id, nombre, descripcion, cantidad_rendimiento, insumos: [{ insumo_producto_id, cantidad }] }` |
| PATCH | `/api/recetas/{id}/estado` | `{ activo }` |
| GET | `/api/producciones` | `sucursal_id`, `estado`, `turno`, `desde`, `hasta`, `q` (producto), `per_page`. |
| GET | `/api/producciones/{id}` | Con productos y consumos. |
| POST | `/api/producciones` | Crea borrador. `{ sucursal_id?, fecha_produccion, turno, observaciones, items: [{ producto_id, receta_id?, cantidad_producida, consumos: [{ insumo_producto_id, cantidad_real }] }] }` (el gerente debe enviar `sucursal_id`). |
| PUT | `/api/producciones/{id}` | Edita el borrador (mismo cuerpo). |
| POST | `/api/producciones/{id}/completar` | Mismo cuerpo con las cantidades finales; guarda y mueve stock. |
| POST | `/api/producciones/{id}/anular` | `{ motivo }` |

La cantidad teórica la calcula el servidor desde la receta (0 para insumos fuera de la receta). Una orden de otra sucursal responde 403 para quien no es gerente.

## Datos

- `recetas` / `detalle_recetas`, `producciones`, `detalle_producciones` (con `costo_unitario`), `consumos_produccion` (`cantidad_teorica` vs `cantidad_real`).
- Migración `2026_12_04_200000_producciones_completada_por`: quién completó la orden.

## Archivos

- Backend: `ProduccionService`, `ProduccionController`, `RecetaController`, `ProduccionRequest`, `RecetaRequest`, `ProduccionResource`, `RecetaResource`, modelos `Receta`, `DetalleReceta`, `Produccion`, `DetalleProduccion`, `ConsumoProduccion`; tests en `tests/Feature/ProduccionApiTest.php`.
- Frontend: `features/produccion/*` (`ordenes-tab`, `produccion-sheet`, `recetas-tab`, `receta-form-dialog`, `producto-buscador`, `estado-produccion-badge`, `pages/produccion-page`).

Gastos operativos (luz, limpieza, planilla), con salida opcional desde la caja: ver `09-modulo-gastos.md`.
