<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Qué se produjo en la orden (producto terminado y cantidad) y qué insumos se consumieron realmente.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('detalle_producciones', function (Blueprint $table) {
            $table->id();
            $table->foreignId('produccion_id')->constrained('producciones')->cascadeOnDelete();
            $table->foreignId('receta_id')->nullable()->constrained('recetas')->restrictOnDelete();
            $table->foreignId('producto_id')->constrained('productos')->restrictOnDelete();
            $table->decimal('cantidad_producida', 12, 3);
            $table->decimal('costo_unitario', 12, 4)->nullable(); // calculado con los insumos consumidos
            $table->timestamps();
        });

        Schema::create('consumos_produccion', function (Blueprint $table) {
            $table->id();
            $table->foreignId('detalle_produccion_id')->constrained('detalle_producciones')->cascadeOnDelete();
            $table->foreignId('insumo_producto_id')->constrained('productos')->restrictOnDelete();
            $table->decimal('cantidad_teorica', 12, 4); // según receta
            $table->decimal('cantidad_real', 12, 4);    // lo que realmente se usó
            $table->timestamps();

            $table->unique(['detalle_produccion_id', 'insumo_producto_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('consumos_produccion');
        Schema::dropIfExists('detalle_producciones');
    }
};
