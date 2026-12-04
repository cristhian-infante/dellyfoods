<?php

namespace App\Enums;

/** Estado de una orden de producción. */
enum EstadoProduccion: string
{
    use HasValues;

    case Borrador = 'borrador';
    case Completada = 'completada';
    case Anulada = 'anulada';
}
