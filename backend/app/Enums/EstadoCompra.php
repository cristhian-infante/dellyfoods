<?php

namespace App\Enums;

/** Estado de una compra. */
enum EstadoCompra: string
{
    use HasValues;

    case Registrada = 'registrada';
    case Anulada = 'anulada';
}
