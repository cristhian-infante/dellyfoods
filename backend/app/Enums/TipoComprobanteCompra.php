<?php

namespace App\Enums;

/** Comprobante recibido del proveedor. */
enum TipoComprobanteCompra: string
{
    use HasValues;

    case Boleta = 'boleta';
    case Factura = 'factura';
    case NotaVenta = 'nota_venta';
    case SinComprobante = 'sin_comprobante';
}
