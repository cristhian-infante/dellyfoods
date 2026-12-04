<?php

namespace App\Enums;

/** Afectación al IGV del producto o línea de venta. */
enum AfectacionIgv: string
{
    use HasValues;

    case Gravado = 'gravado';
    case Exonerado = 'exonerado';
    case Inafecto = 'inafecto';
}
