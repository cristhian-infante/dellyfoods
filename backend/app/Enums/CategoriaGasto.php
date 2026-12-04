<?php

namespace App\Enums;

/** Categoría de gasto operativo. */
enum CategoriaGasto: string
{
    use HasValues;

    case Servicios = 'servicios';
    case Mantenimiento = 'mantenimiento';
    case Limpieza = 'limpieza';
    case Planilla = 'planilla';
    case Transporte = 'transporte';
    case Alquiler = 'alquiler';
    case Otros = 'otros';
}
