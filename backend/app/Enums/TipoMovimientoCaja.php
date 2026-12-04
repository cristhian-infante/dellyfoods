<?php

namespace App\Enums;

/** Sentido del movimiento de caja. */
enum TipoMovimientoCaja: string
{
    use HasValues;

    case Ingreso = 'ingreso';
    case Egreso = 'egreso';
}
