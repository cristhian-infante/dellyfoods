<?php

namespace App\Exports;

use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

/**
 * Reporte de ventas en Excel: una hoja por vista (resumen, por día/mes, por producto, por vendedor,
 * por cajero, por método, por comprobante y, con todas las sucursales, por sucursal).
 * Recibe el arreglo de ReporteVentasService::generar.
 */
class ReporteVentasExcel
{
    private const FORMATO_SOLES = '"S/ "#,##0.00';

    private const FORMATO_CANTIDAD = '#,##0.###';

    private const METODOS = ['efectivo' => 'Efectivo', 'yape_plin' => 'Yape / Plin', 'tarjeta' => 'Tarjeta', 'transferencia' => 'Transferencia'];

    private const COMPROBANTES = ['ticket' => 'Ticket', 'boleta' => 'Boleta', 'factura' => 'Factura'];

    /** @param  array<string, mixed>  $reporte */
    public function __construct(private readonly array $reporte, private readonly string $alcance) {}

    public function nombreArchivo(): string
    {
        return "ventas_{$this->reporte['desde']}_al_{$this->reporte['hasta']}.xlsx";
    }

    /** Escribe el archivo en la salida (para response()->streamDownload). */
    public function guardarEn(string $destino = 'php://output'): void
    {
        $libro = new Spreadsheet;
        $libro->getProperties()->setTitle('Reporte de ventas')->setCreator('TIENDA');
        $libro->removeSheetByIndex(0);

        $r = $this->reporte;
        $this->hojaResumen($libro);
        $porMes = $r['agrupacion'] === 'mes';
        $this->hoja($libro, $porMes ? 'Por mes' : 'Por día', [$porMes ? 'Mes' : 'Fecha', 'Tickets', 'Total'],
            array_map(fn ($p) => [$p['periodo'], $p['tickets'], $p['total']], $r['por_periodo']),
            ['C' => self::FORMATO_SOLES], totalEn: ['B', 'C']);
        $this->hoja($libro, 'Por producto', ['Producto', 'SKU', 'Categoría', 'Unidad', 'Cantidad', 'Total', '% del total'],
            array_map(fn ($p) => [$p['nombre'], $p['sku'], $p['categoria'], $p['unidad'], $p['cantidad'], $p['total'], $p['participacion'] / 100], $r['por_producto']),
            ['E' => self::FORMATO_CANTIDAD, 'F' => self::FORMATO_SOLES, 'G' => '0.0%'], totalEn: ['F']);
        $this->hoja($libro, 'Por vendedor', ['Vendedor', 'Tickets', 'Total'],
            array_map(fn ($u) => [$u['nombre'], $u['tickets'], $u['total']], $r['por_vendedor']),
            ['C' => self::FORMATO_SOLES], totalEn: ['B', 'C']);
        $this->hoja($libro, 'Por cajero', ['Cajero', 'Tickets', 'Total'],
            array_map(fn ($u) => [$u['nombre'], $u['tickets'], $u['total']], $r['por_cajero']),
            ['C' => self::FORMATO_SOLES], totalEn: ['B', 'C']);
        $this->hoja($libro, 'Por método de pago', ['Método', 'Pagos', 'Total'],
            array_map(fn ($m) => [self::METODOS[$m['metodo_pago']] ?? $m['metodo_pago'], $m['pagos'], $m['total']], $r['por_metodo']),
            ['C' => self::FORMATO_SOLES], totalEn: ['B', 'C']);
        $this->hoja($libro, 'Por comprobante', ['Comprobante', 'Cantidad', 'Total'],
            array_map(fn ($c) => [self::COMPROBANTES[$c['tipo_comprobante']] ?? $c['tipo_comprobante'], $c['cantidad'], $c['total']], $r['por_comprobante']),
            ['C' => self::FORMATO_SOLES], totalEn: ['B', 'C']);
        if ($r['por_sucursal']) {
            $this->hoja($libro, 'Por sucursal', ['Sucursal', 'Tickets', 'Total'],
                array_map(fn ($s) => [$s['nombre'], $s['tickets'], $s['total']], $r['por_sucursal']),
                ['C' => self::FORMATO_SOLES], totalEn: ['B', 'C']);
        }

        $libro->setActiveSheetIndex(0);
        (new Xlsx($libro))->save($destino);
        $libro->disconnectWorksheets();
    }

    private function hojaResumen(Spreadsheet $libro): void
    {
        $r = $this->reporte;
        $hoja = $libro->createSheet()->setTitle('Resumen');
        $filas = [
            ['Reporte de ventas'],
            ['Periodo', "{$r['desde']} al {$r['hasta']}"],
            ['Sucursal', $this->alcance],
            ['Generado', now()->format('Y-m-d H:i')],
            [],
            ['Total vendido (cobrado)', $r['resumen']['total']],
            ['Tickets', $r['resumen']['tickets']],
            ['Ticket promedio', $r['resumen']['ticket_promedio']],
            ['Descuentos', $r['resumen']['descuentos']],
            ['Ventas anuladas', $r['resumen']['anuladas']['cantidad']],
            ['Monto anulado', $r['resumen']['anuladas']['total']],
            [],
            ['Solo se cuentan ventas cobradas, por fecha de cobro. Las anuladas no suman al total.'],
        ];
        $hoja->fromArray($filas, null, 'A1', true);
        $hoja->getStyle('A1')->getFont()->setBold(true)->setSize(14);
        $hoja->getStyle('A6:A11')->getFont()->setBold(true);
        foreach (['B6', 'B8', 'B9', 'B11'] as $celda) {
            $hoja->getStyle($celda)->getNumberFormat()->setFormatCode(self::FORMATO_SOLES);
        }
        $hoja->getStyle('A13')->getFont()->setItalic(true);
        $hoja->getColumnDimension('A')->setWidth(28);
        $hoja->getColumnDimension('B')->setWidth(26);
    }

    /**
     * @param  list<string>  $encabezados
     * @param  list<list<mixed>>  $filas
     * @param  array<string, string>  $formatos  columna => formato numérico
     * @param  list<string>  $totalEn  columnas a sumar en la fila final
     */
    private function hoja(Spreadsheet $libro, string $titulo, array $encabezados, array $filas, array $formatos, array $totalEn = []): void
    {
        $hoja = $libro->createSheet()->setTitle($titulo);
        $hoja->fromArray($encabezados, null, 'A1');
        if ($filas) {
            $hoja->fromArray($filas, null, 'A2', true);
        }

        $ultimaCol = $hoja->getHighestColumn();
        $ultimaFila = count($filas) + 1;
        $this->encabezado($hoja, "A1:{$ultimaCol}1");

        if ($filas && $totalEn) {
            $filaTotal = $ultimaFila + 1;
            $hoja->setCellValue("A{$filaTotal}", 'Total');
            foreach ($totalEn as $col) {
                $hoja->setCellValue("{$col}{$filaTotal}", "=SUM({$col}2:{$col}{$ultimaFila})");
            }
            $hoja->getStyle("A{$filaTotal}:{$ultimaCol}{$filaTotal}")->getFont()->setBold(true);
            $ultimaFila = $filaTotal;
        }

        foreach ($formatos as $col => $formato) {
            $hoja->getStyle("{$col}2:{$col}{$ultimaFila}")->getNumberFormat()->setFormatCode($formato);
        }
        foreach (range('A', $ultimaCol) as $col) {
            $hoja->getColumnDimension($col)->setAutoSize(true);
        }
        $hoja->freezePane('A2');
        if ($filas) {
            $hoja->setAutoFilter("A1:{$ultimaCol}".(count($filas) + 1));
        }
    }

    private function encabezado(Worksheet $hoja, string $rango): void
    {
        $estilo = $hoja->getStyle($rango);
        $estilo->getFont()->setBold(true);
        $estilo->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('F3E5D8');
    }
}
