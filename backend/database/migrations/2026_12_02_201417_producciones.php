<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Orden de producción de un turno. Al completarse genera:
 *  - salidas de inventario por los insumos consumidos (`consumos_produccion`)
 *  - entradas de inventario por lo producido (`detalle_producciones`)
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('producciones', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sucursal_id')->constrained('sucursales')->restrictOnDelete();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->string('turno', 20);                         // App\Enums\Turno
            $table->date('fecha_produccion');
            $table->string('estado', 20)->default('borrador');   // App\Enums\EstadoProduccion
            $table->timestamp('completada_en')->nullable();
            $table->timestamp('anulada_en')->nullable();
            $table->foreignId('anulada_por')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('motivo_anulacion')->nullable();
            $table->text('observaciones')->nullable();
            $table->timestamps();

            $table->index(['sucursal_id', 'fecha_produccion']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('producciones');
    }
};
