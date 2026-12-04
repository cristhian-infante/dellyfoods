<?php

namespace App\Enums;

/** Motivo del movimiento de inventario. */
enum MotivoMovimientoInventario: string
{
    use HasValues;

    case InventarioInicial = 'inventario_inicial';
    case Compra = 'compra';
    case AnulacionCompra = 'anulacion_compra';
    case Venta = 'venta';
    case AnulacionVenta = 'anulacion_venta';
    case ProduccionConsumo = 'produccion_consumo';
    case ProduccionIngreso = 'produccion_ingreso';
    case AnulacionProduccion = 'anulacion_produccion';
    case TrasladoSalida = 'traslado_salida';
    case TrasladoIngreso = 'traslado_ingreso';
    case Merma = 'merma';
    case AjusteManual = 'ajuste_manual';
}
