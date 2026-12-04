<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Series y correlativos de comprobantes por sucursal (ej. SUC-01: B001, F001, T001).
 * Para tomar el siguiente número: SELECT ... FOR UPDATE (lockForUpdate) e incrementar
 * `ultimo_numero` dentro de la misma transacción que crea la venta.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('series_comprobante', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sucursal_id')->constrained('sucursales')->restrictOnDelete();
            $table->string('tipo_comprobante', 20); // App\Enums\TipoComprobanteVenta
            $table->string('serie', 4)->unique();
            $table->unsignedInteger('ultimo_numero')->default(0);
            $table->boolean('activo')->default(true);
            $table->timestamps();

            $table->index(['sucursal_id', 'tipo_comprobante']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('series_comprobante');
    }
};
