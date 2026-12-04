# Dashboard

Resumen del día (`/dashboard`, `GET /api/dashboard`). Lo ven todos los roles (`dashboard.ver`), pero **cada uno ve solo lo suyo**: el backend arma cada bloque según los permisos del usuario. Se actualiza solo cada minuto (y con el botón ⟳).

“Hoy” es el día de la tienda en hora de Perú (`APP_TIMEZONE`, por defecto `America/Lima`; antes el backend estaba en UTC y desde las 7 p. m. ya contaba como “mañana”).

## Qué ve cada rol

| Bloque | Gerente | Supervisor | Cajero | Vendedor | Producción |
|---|:-:|:-:|:-:|:-:|:-:|
| Ventas de hoy vs ayer, tickets, gastos de hoy | ✓ | ✓ | | | |
| Ganancia estimada | ✓ | | | | |
| Gráfico de ventas de los últimos 7 días | ✓ | ✓ | | | |
| Cobrado hoy por método de pago | ✓ | ✓ | | | |
| Más vendidos hoy (top 5 por monto) | ✓ | ✓ | | | |
| Pedidos por cobrar | ✓ | ✓ | ✓ | | |
| Estado de caja (abierta, cajero, efectivo) | ✓ todas | ✓ | ✓ | | |
| Mis pedidos de hoy (cobrados, por cobrar, anulados) | | | | ✓ | |
| Producción (órdenes de hoy y borradores pendientes o atrasados) | ✓ | ✓ | | | ✓ |
| Stock bajo | todo | todo | lo vendible | lo vendible | solo insumos |

- **Sucursal**: el gerente ve **todas las sucursales** por defecto y puede elegir una en el selector (`?sucursal=`). Los demás siempre ven la suya.
- **Ventas** = ventas **cobradas** (estado pagada) según la fecha de cobro. Los pedidos por cobrar no cuentan hasta que se cobran.
- **Ganancia estimada** = ventas de hoy − (cantidad vendida × **costo actual** del producto). No se guarda el costo histórico de cada venta, así que si cambias el costo de un producto cambia también la estimación. Si un producto tiene mal el costo (por ejemplo, el costo de una caja completa en un producto que se vende por unidad), la ganancia sale distorsionada.
- **Stock bajo**: el mínimo se compara con el stock **de cada sucursal**. Con “todas”, cada alerta dice en qué sucursal está y muestra el stock de esa sucursal (no la suma). Se listan hasta 8 (primero lo agotado); “Ver todos” abre Productos filtrado por stock bajo.

## Archivos

- Backend: `DashboardController` (solo lectura); ruta `GET /api/dashboard` con `permission:dashboard.ver`; `config/app.php` (`timezone`); tests en `tests/Feature/DashboardApiTest.php`.
- Frontend: `features/dashboard/*`: `hooks/use-dashboard`, `components/resumen-ventas` (indicadores, gráfico de 7 días, métodos de pago, más vendidos), `components/tarjetas-operacion` (cajas, por cobrar, mis pedidos, producción, stock bajo) y `pages/dashboard-page`.

Siguiente: [Reportes](12-reportes.md).
