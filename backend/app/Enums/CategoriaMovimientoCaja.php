<?php

namespace App\Enums;

/** Origen del movimiento de caja. */
enum CategoriaMovimientoCaja: string
{
    use HasValues;

    case Apertura = 'apertura';
    case Venta = 'venta';
    case Compra = 'compra';
    case Gasto = 'gasto';
    case Planilla = 'planilla';
    case Deposito = 'deposito';
    case Retiro = 'retiro';
    case Ajuste = 'ajuste';
}
