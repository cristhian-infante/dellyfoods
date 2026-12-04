<?php

namespace App\Http\Controllers\Api;

use App\Exports\ReporteVentasExcel;
use App\Http\Controllers\Controller;
use App\Models\Sucursal;
use App\Models\User;
use App\Services\ReporteVentasService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Reportes (gerente: todas las sucursales o una; supervisor: siempre la suya).
 */
class ReporteController extends Controller
{
    /** Rango máximo de una consulta. */
    private const MAX_DIAS = 366;

    public function __construct(private readonly ReporteVentasService $ventas) {}

    public function ventas(Request $request): JsonResponse
    {
        [$desde, $hasta, $sucursalId] = $this->filtros($request);

        return response()->json(['data' => $this->ventas->generar($desde, $hasta, $sucursalId)]);
    }

    public function ventasExcel(Request $request): StreamedResponse
    {
        [$desde, $hasta, $sucursalId] = $this->filtros($request);
        $alcance = $sucursalId ? Sucursal::whereKey($sucursalId)->value('nombre') : 'Todas las sucursales';
        $excel = new ReporteVentasExcel($this->ventas->generar($desde, $hasta, $sucursalId), $alcance);

        return response()->streamDownload(
            fn () => $excel->guardarEn(),
            $excel->nombreArchivo(),
            ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
        );
    }

    /** @return array{0: Carbon, 1: Carbon, 2: int|null} */
    private function filtros(Request $request): array
    {
        $datos = $request->validate([
            'desde' => ['required', 'date_format:Y-m-d'],
            'hasta' => ['required', 'date_format:Y-m-d', 'after_or_equal:desde', 'before_or_equal:today'],
            'sucursal_id' => ['nullable', 'integer', 'exists:sucursales,id'],
        ], [
            'hasta.after_or_equal' => 'La fecha final no puede ser anterior a la inicial.',
            'hasta.before_or_equal' => 'La fecha final no puede ser futura.',
        ]);

        $desde = Carbon::parse($datos['desde']);
        $hasta = Carbon::parse($datos['hasta']);
        if ((int) $desde->diffInDays($hasta) + 1 > self::MAX_DIAS) {
            throw ValidationException::withMessages(['desde' => 'El periodo no puede ser mayor a un año.']);
        }

        /** @var User $user */
        $user = $request->user();

        // El supervisor siempre ve su sucursal, pida lo que pida.
        return [$desde, $hasta, $user->resolverSucursalId(isset($datos['sucursal_id']) ? (int) $datos['sucursal_id'] : null)];
    }
}
