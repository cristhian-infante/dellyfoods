<?php

namespace App\Enums;

/** Medio de pago usado en ventas, compras y gastos. */
enum MetodoPago: string
{
    use HasValues;

    case Efectivo = 'efectivo';
    case YapePlin = 'yape_plin';
    case Tarjeta = 'tarjeta';
    case Transferencia = 'transferencia';
}
