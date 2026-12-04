<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\EmpresaRequest;
use App\Models\Empresa;
use Illuminate\Http\JsonResponse;

/** Datos del emisor que se imprimen en los comprobantes. */
class EmpresaController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json(['data' => $this->datos(Empresa::actual())]);
    }

    public function update(EmpresaRequest $request): JsonResponse
    {
        $empresa = Empresa::actual();
        $empresa->update($request->validated());

        return response()->json(['data' => $this->datos($empresa)]);
    }

    private function datos(Empresa $empresa): array
    {
        return $empresa->only([
            'ruc',
            'razon_social',
            'nombre_comercial',
            'direccion_fiscal',
            'telefono',
            'correo',
            'mensaje_comprobante',
        ]);
    }
}
