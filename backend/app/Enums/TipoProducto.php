<?php

namespace App\Enums;

/** Tipo de producto en el catálogo. */
enum TipoProducto: string
{
    use HasValues;

    case ProductoTerminado = 'producto_terminado';
    case Insumo = 'insumo';
    case Ambos = 'ambos';
}
