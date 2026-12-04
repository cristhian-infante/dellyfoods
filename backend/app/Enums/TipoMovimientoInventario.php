<?php

namespace App\Enums;

/** Sentido del movimiento de inventario. */
enum TipoMovimientoInventario: string
{
    use HasValues;

    case Entrada = 'entrada';
    case Salida = 'salida';
    case Ajuste = 'ajuste';
}
