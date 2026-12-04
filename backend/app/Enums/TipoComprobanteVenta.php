<?php

namespace App\Enums;

/** Comprobante emitido al cliente. */
enum TipoComprobanteVenta: string
{
    use HasValues;

    case Ticket = 'ticket';
    case Boleta = 'boleta';
    case Factura = 'factura';
}
