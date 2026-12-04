<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\SucursalRequest;
use App\Http\Resources\SucursalResource;
use App\Models\Sucursal;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class SucursalController extends Controller
{
    /** Sucursales activas que el usuario puede consultar (solo la suya si tiene una asignada). */
    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        $sucursales = Sucursal::query()
            ->where('activo', true)
            ->unless($user->accedeATodasLasSucursales(), fn ($q) => $q->whereKey($user->sucursal_id))
            ->orderBy('codigo')
            ->get();

        return SucursalResource::collection($sucursales);
    }

    /** Nombre, dirección y teléfono (se imprimen en los comprobantes de esa sucursal). */
    public function update(SucursalRequest $request, Sucursal $sucursal): SucursalResource
    {
        $sucursal->update($request->validated());

        return new SucursalResource($sucursal);
    }
}
