<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Traslado de mercadería entre sucursales (ej. lo producido en la principal se envía a la secundaria).
 * Al enviar: salida en origen. Al recibir: entrada en destino por la cantidad recibida.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('traslados', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sucursal_origen_id')->constrained('sucursales')->restrictOnDelete();
            $table->foreignId('sucursal_destino_id')->constrained('sucursales')->restrictOnDelete();
            $table->foreignId('enviado_por')->constrained('users')->restrictOnDelete();
            $table->foreignId('recibido_por')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('estado', 20)->default('enviado'); // App\Enums\EstadoTraslado
            $table->timestamp('enviado_en');
            $table->timestamp('recibido_en')->nullable();
            $table->text('observaciones')->nullable();
            $table->timestamps();

            $table->index(['sucursal_destino_id', 'estado']);
        });

        Schema::create('detalle_traslados', function (Blueprint $table) {
            $table->id();
            $table->foreignId('traslado_id')->constrained('traslados')->cascadeOnDelete();
            $table->foreignId('producto_id')->constrained('productos')->restrictOnDelete();
            $table->decimal('cantidad_enviada', 12, 3);
            $table->decimal('cantidad_recibida', 12, 3)->nullable();
            $table->timestamps();

            $table->unique(['traslado_id', 'producto_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('detalle_traslados');
        Schema::dropIfExists('traslados');
    }
};
