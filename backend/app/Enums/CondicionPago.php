<?php

namespace App\Enums;

/** Condición de pago de una compra. */
enum CondicionPago: string
{
    use HasValues;

    case Contado = 'contado';
    case Credito = 'credito';
}
