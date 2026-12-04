<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Insumos de una receta, en la unidad del insumo (ej. 0.0050 kg de pimienta).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('detalle_recetas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('receta_id')->constrained('recetas')->cascadeOnDelete();
            $table->foreignId('insumo_producto_id')->constrained('productos')->restrictOnDelete();
            $table->decimal('cantidad', 12, 4);
            $table->timestamps();

            $table->unique(['receta_id', 'insumo_producto_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('detalle_recetas');
    }
};
