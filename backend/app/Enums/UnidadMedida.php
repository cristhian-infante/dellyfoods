<?php

namespace App\Enums;

/** Unidad de medida del producto. */
enum UnidadMedida: string
{
    use HasValues;

    case Unidad = 'und';
    case Kilogramo = 'kg';
    case Gramo = 'g';
    case Litro = 'lt';
    case Mililitro = 'ml';
    case Saco = 'saco';
    case Caja = 'caja';
    case Paquete = 'paquete';
    case Docena = 'docena';
}
