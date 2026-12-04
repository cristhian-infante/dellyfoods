<?php

namespace App\Enums;

/**
 * Utilidades comunes para enums respaldados por string.
 * Uso en validaciones: Rule::in(MetodoPago::values()) o Rule::enum(MetodoPago::class).
 */
trait HasValues
{
    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
