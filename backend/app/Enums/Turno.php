<?php

namespace App\Enums;

/** Turno de trabajo. */
enum Turno: string
{
    use HasValues;

    case Manana = 'manana';
    case Tarde = 'tarde';
}
