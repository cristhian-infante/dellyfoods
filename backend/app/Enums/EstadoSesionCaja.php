<?php

namespace App\Enums;

/** Estado de una sesión (turno) de caja. */
enum EstadoSesionCaja: string
{
    use HasValues;

    case Abierta = 'abierta';
    case Cerrada = 'cerrada';
}
