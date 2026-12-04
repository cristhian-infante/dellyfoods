<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\ClienteRequest;
use App\Http\Resources\ClienteResource;
use App\Models\Cliente;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ClienteController extends Controller
{
    /** Búsqueda por documento exacto o nombre parcial (para el cobro). */
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate(['q' => ['nullable', 'string', 'max:100']]);
        $q = trim((string) $request->input('q'));

        $clientes = Cliente::query()
            ->where('activo', true)
            ->when($q !== '', fn ($query) => $query->where(fn ($sub) => $sub
                ->where('numero_documento', $q)
                ->orWhereLike('nombre', "%{$q}%")))
            ->orderBy('nombre')
            ->limit(20)
            ->get();

        return ClienteResource::collection($clientes);
    }

    public function store(ClienteRequest $request): JsonResponse
    {
        $cliente = Cliente::create($request->validated() + ['activo' => true]);

        return (new ClienteResource($cliente))->response()->setStatusCode(201);
    }

    public function update(ClienteRequest $request, Cliente $cliente): ClienteResource
    {
        $cliente->update($request->validated());

        return new ClienteResource($cliente);
    }
}
