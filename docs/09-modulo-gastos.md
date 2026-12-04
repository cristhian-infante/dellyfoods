# Módulo Gastos

Gastos operativos de cada sucursal (luz, limpieza, planilla…). Si se pagan **en efectivo con dinero de la caja**, se descuentan de la caja abierta. No se borran: se **anulan con motivo**.

Permisos:

| Permiso | Quién | Puede |
|---|---|---|
| `gastos.registrar` | cajero | Registrar y ver los gastos de su sucursal. |
| `gastos.gestionar` | gerente general, supervisor | Lo anterior y **anular**. |

Cada uno opera en su sucursal; el gerente elige la sucursal con el selector de la página (`?sucursal=`).

## Categorías (fijas)

Servicios (luz, agua, internet), mantenimiento, limpieza, planilla / pagos al personal, transporte, alquiler y otros (`App\Enums\CategoriaGasto`).

## Registrar (`/gastos`, formulario de la izquierda)

- Categoría, descripción (obligatoria), monto, fecha (hoy por defecto, no futura), método de pago y N° de recibo opcional.
- Con **efectivo** aparece **“Dinero de la caja”** (activado por defecto): muestra el efectivo de la caja abierta y no deja registrar si no hay caja o no alcanza. Desactivado = se pagó con dinero de fuera de la caja.
- Si sale de la caja: egreso en la caja abierta, categoría *Gasto* (o *Planilla* si la categoría es planilla), descripción “Gasto: …”.

## Consultar (lista de la derecha)

- Periodo **desde/hasta** (por defecto el mes actual), estado (vigentes/anulados/todos) y búsqueda por descripción o N° de recibo.
- **Total gastado** del periodo y chips por categoría (solo vigentes); un clic en una categoría filtra la lista.
- Cada fila: fecha, descripción, categoría, N° de recibo, quién registró, método y si salió “de la caja”.
- **Anular** (solo `gastos.gestionar`, con motivo): queda tachado en el historial con quién y por qué. Si salió de la caja, se registra el **ingreso de vuelta en la caja abierta** (exige caja abierta).

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/gastos` | `sucursal_id`, `categoria`, `metodo_pago`, `estado` (vigentes/anulados/todos, por defecto vigentes), `desde`, `hasta`, `q`, `per_page`. Devuelve además `resumen { total, cantidad, por_categoria[] }` del periodo (solo vigentes). |
| POST | `/api/gastos` | `{ sucursal_id?, categoria, descripcion, monto, metodo_pago, pagado_desde_caja, fecha_gasto?, numero_comprobante? }` (el gerente debe enviar `sucursal_id`). |
| POST | `/api/gastos/{id}/anular` | `{ motivo }` — 403 si es de otra sucursal y no eres gerente. |

## Datos

- `gastos`: además de los campos base, `pagado_desde_caja`, `anulado_en`, `anulado_por`, `motivo_anulacion` (migración `2026_12_04_300000_gastos_caja_y_anulacion`).
- `CajaService::sesionConEfectivo()` (compartido con Compras) valida la caja abierta y el efectivo suficiente.

## Archivos

- Backend: `Gasto`, `GastoService`, `GastoController`, `GastoRequest`, `GastoResource`; tests en `tests/Feature/GastosApiTest.php`.
- Frontend: `features/gastos/*` (`registrar-gasto-form`, `lista-gastos`, `anular-gasto-dialog`, `pages/gastos-page`).

Siguiente: [Módulo Trabajadores](10-modulo-trabajadores.md).
