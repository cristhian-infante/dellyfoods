<?php

namespace App\Enums;

/** Estado de una venta (el vendedor crea el pedido, el cajero cobra). */
enum EstadoVenta: string
{
    use HasValues;

    case PendienteCobro = 'pendiente_cobro';
    case Pagada = 'pagada';
    case Anulada = 'anulada';
}
