# Reportes: ventas

Pantalla `/reportes`. Muestra las ventas cobradas de un periodo y permite descargarlas en Excel (.xlsx).

## Qué incluye

- **Filtros:** fecha desde y hasta, con atajos (Hoy, Ayer, Esta semana, Este mes, Mes pasado, Este año). El gerente también elige sucursal o "Todas". Los filtros quedan en la URL (`?desde=&hasta=&sucursal=`).
- **Indicadores:** total vendido, tickets cobrados con su ticket promedio, descuentos y ventas anuladas (cantidad y monto).
- **Gráfico:** ventas por día. Si el rango pasa de 62 días, se muestran por mes. Al pasar el mouse sobre una barra se ve el total y los tickets.
- **Por producto:** cantidad, total y participación. Tiene búsqueda; se muestran los 15 primeros y el botón "Ver los N" abre el resto.
- **Tablas resumen:** por método de pago, por comprobante, por vendedor, por cajero y, si se eligieron todas las sucursales, por sucursal.

## Reglas

- Solo cuentan las ventas **pagadas**, según su fecha de emisión (`emitida_en`, hora de Lima). Las anuladas se informan aparte y no suman.
- El rango puede durar como máximo 366 días, y `hasta` no puede ser posterior a hoy.
- El supervisor ve siempre su propia sucursal, aunque envíe otra (`resolverSucursalId`).

## Excel

`GET /api/reportes/ventas/excel` con los mismos filtros. Genera `ventas_{desde}_al_{hasta}.xlsx` con estas hojas:

- Resumen;
- Por día o Por mes;
- Por producto;
- Por vendedor;
- Por cajero;
- Por método de pago;
- Por comprobante;
- Por sucursal, solo cuando aplica.

Los montos tienen formato `S/ #,##0.00`. Cada hoja trae una fila Total con `=SUM`, el encabezado fijo y autofiltro. Usa `phpoffice/phpspreadsheet`.

## Permisos

Pueden entrar quienes tengan `reportes.ver_sucursal` (supervisor) o `reportes.ver_todas_sucursales` (gerente).

## Archivos

- **Backend:**
  - `app/Services/ReporteVentasService.php` hace los cálculos.
  - `app/Exports/ReporteVentasExcel.php` arma el libro.
  - `ReporteController` expone `ventas` y `ventasExcel`, y valida los filtros.
  - Las rutas están en `routes/api.php`.
  - Los tests están en `tests/Feature/ReportesApiTest.php`.
- **Frontend:**
  - `features/reportes/*` contiene `types`, `hooks/use-reportes` (consulta y descarga), `components/reporte-ventas` y `pages/reportes-page`.
  - El gráfico de barras está en `components/shared/grafico-barras.tsx`, compartido con el Dashboard.

## Pendiente (no elegido aún)

Estado de resultados, cierres de caja e inventario valorizado.

Siguiente: [Seguridad](13-seguridad.md).
