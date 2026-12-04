# Módulo Productos

Catálogo de productos e insumos, stock por sucursal y kardex (historial de movimientos).

## Quién puede hacer qué

| Acción | Permiso | Roles (seeder) |
|---|---|---|
| Ver productos, stock y kardex | `inventario.ver` o `productos.gestionar` | todos |
| Crear / editar / activar-desactivar productos y gestionar categorías | `productos.gestionar` | gerente, supervisor |
| Ajustar stock (inventario inicial, merma, ajuste manual) | `inventario.ajustar` | gerente, supervisor |

- **Usuario con sucursal asignada** (supervisor, cajero, vendedor…): ve y ajusta solo el stock de **su** sucursal. Si envía otro `sucursal_id`, el backend lo ignora.
- **Gerente** (`sucursal_id = null`): ve el stock total o el de la sucursal que filtre, y debe elegir la sucursal al ajustar.

## Contenido por unidad

Un saco, caja o paquete puede indicar **cuánto contiene** (`contenido_cantidad` + `contenido_unidad`: kg, g, lt, ml o und), ej. *1 saco = 50 kg*. Es opcional y no se pide para productos que ya están en kg, g, lt o ml.

- El **stock, las compras y el kardex siguen en la unidad del producto** (sacos).
- Recetas y producción lo usan para trabajar en kilos: “5 kg” en lugar de “0.1 saco”, y el stock como “4 sacos + 45 kg” (sacos cerrados + lo que queda en el abierto). Ver `08-modulo-produccion.md`.
- Migración `2026_12_04_400000_productos_contenido_por_unidad`. En el seeder, *Harina Pastelera Saco 50kg* = 50 kg.
- El stock guarda 3 decimales de saco: con sacos de 50 kg la precisión es de 50 g.

## API (`routes/api.php`, todo bajo `auth:sanctum`)

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/sucursales` | Sucursales visibles para el usuario |
| GET | `/api/categorias` | Categorías activas con `productos_count` (`?todas=1` incluye inactivas) |
| POST | `/api/categorias` | Crear categoría |
| PUT | `/api/categorias/{id}` | Editar categoría (nombre, `activo`) |
| DELETE | `/api/categorias/{id}` | Eliminar: solo si no tiene productos; si tiene, 409 → hay que desactivarla |
| GET | `/api/productos` | Listado paginado. Filtros: `q`, `categoria_id`, `tipo`, `estado` (`activos` por defecto · `inactivos` · `todos`), `bajo_stock=1`, `vendible=1` (excluye insumos; lo usa el punto de venta), `ids[]` (productos puntuales), `sucursal_id`, `per_page`, `page`. Con sucursal devuelve también `stock_reservado` / `stock_disponible` (pedidos por cobrar) |
| GET | `/api/productos/{id}` | Detalle con `stocks[]` por sucursal |
| POST | `/api/productos` | Crear |
| PUT | `/api/productos/{id}` | Editar |
| PATCH | `/api/productos/{id}/estado` | `{ "activo": bool }` — los productos no se eliminan para no romper el historial |
| GET | `/api/productos/{id}/movimientos` | Kardex paginado, más reciente primero |
| POST | `/api/productos/{id}/ajustes` | Ajuste manual de stock |

### Stock mínimo (alerta de "bajo stock")

- Un solo `stock_minimo` por producto, el **mismo para todas las sucursales**, comparado con el stock de **cada** sucursal.
- Hay alerta cuando el stock **llega** al mínimo: `stock <= stock_minimo`. Con mínimo 0 nunca hay alerta.
- En la vista de todas las sucursales (gerente) basta con que una sucursal llegue al mínimo; `sucursales_bajo_stock` dice cuáles.
- Mismo criterio en `Producto::scopeBajoStock()`, `ProductoResource` y la tabla del frontend.

### Categorías

- Botón **Categorías** en la página de Productos: renombrar, activar/desactivar y eliminar (`categorias-sheet.tsx`).
- Solo se elimina si no tiene productos (ni activos ni inactivos). Si tiene, se desactiva: deja de ofrecerse al crear o cambiar la categoría de un producto, pero los productos que ya la tienen la conservan (al editarlos aparece como "(inactiva)").

### Reglas del ajuste de stock (`AjusteStockRequest`)

| Tipo | Motivos permitidos |
|---|---|
| `entrada` | `inventario_inicial`, `ajuste_manual` |
| `salida` | `merma`, `ajuste_manual` |

- `cantidad` > 0. `ajuste_manual` exige `observaciones`.
- No se puede ajustar un producto inactivo.
- El stock nunca queda negativo ("Stock insuficiente: hay X y se intenta retirar Y.").
- Los demás motivos (venta, compra, producción, traslado) los generarán sus propios módulos llamando a `InventarioService::registrarMovimiento()`, que bloquea la fila de stock (`lockForUpdate`) y escribe el kardex con el `saldo_posterior`.

### Archivos backend

- Controladores: `app/Http/Controllers/Api/{Producto,Categoria,Sucursal,Inventario}Controller.php`
- Validación: `app/Http/Requests/Api/{ProductoIndex,Producto,Categoria,AjusteStock,MovimientoIndex}Request.php`
- Respuestas: `app/Http/Resources/{Producto,Categoria,Sucursal,MovimientoInventario}Resource.php`
- Servicio: `app/Services/InventarioService.php`
- Tests: `tests/Feature/ProductosApiTest.php` (14 casos: permisos, validaciones, stock negativo, sucursal propia, kardex)

## Frontend (`frontend/src/features/productos`)

```
api/productos-service.ts      llamadas HTTP (sin estado)
hooks/use-productos.ts        TanStack Query: queries, mutaciones e invalidación de caché
types.ts                      tipos que reflejan los Resources del backend
constants.ts                  etiquetas en español y motivos permitidos por tipo
schemas.ts                    validación de formularios con zod (strings → números al enviar)
components/
  productos-toolbar.tsx       búsqueda (con debounce) y filtros
  productos-table.tsx         tabla + menú de acciones según permisos
  producto-form-dialog.tsx    crear / editar
  categoria-form-dialog.tsx   alta rápida de categoría desde el formulario
  categorias-sheet.tsx        gestión de categorías (renombrar, activar/desactivar, eliminar)
  ajuste-stock-dialog.tsx     entrada / salida con stock actual
  kardex-sheet.tsx            stock por sucursal + movimientos
pages/productos-page.tsx      orquesta todo; los filtros viven en la URL (?q=…&categoria_id=…)
```

Piezas compartidas agregadas para los siguientes módulos:

- `lib/query-client.ts` — caché global (no reintenta errores 4xx). Se limpia al cerrar sesión.
- `lib/form-errors.ts` — `applyApiValidationErrors()` copia los 422 de Laravel a los campos del formulario.
- `lib/format.ts` — `formatMoney` (S/), `formatQuantity`, `formatDateTime`.
- `lib/api-types.ts` — `PaginatedResponse<T>`, `ResourceResponse<T>`.
- `components/shared/data-pagination.tsx`, `components/shared/options-select.tsx`.
- `hooks/use-debounced-value.ts`.
- Notificaciones con `sonner` (`<Toaster />` en `App.tsx`).

Librerías nuevas: `@tanstack/react-query`, `react-hook-form`, `zod`, `@hookform/resolvers`.
