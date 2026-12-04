<?php

namespace App\Enums;

/** Tipo de documento de identidad (personas y empresas). */
enum TipoDocumentoIdentidad: string
{
    use HasValues;

    case Dni = 'dni';
    case Ruc = 'ruc';
    case CarnetExtranjeria = 'ce';
    case Pasaporte = 'pasaporte';
}
