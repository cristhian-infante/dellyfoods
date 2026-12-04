<?php

namespace App\Enums;

/** Estado de un traslado entre sucursales. */
enum EstadoTraslado: string
{
    use HasValues;

    case Enviado = 'enviado';
    case Recibido = 'recibido';
    case Anulado = 'anulado';
}
