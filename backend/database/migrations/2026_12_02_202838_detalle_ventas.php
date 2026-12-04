<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Líneas de la venta. Nombre, unidad y afectación se copian del producto al vender.
 * `precio_unitario` incluye IGV; `igv` es el impuesto contenido en `subtotal`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('detalle_ventas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('venta_id')->constrained('ventas')->cascadeOnDelete();
            $table->foreignId('producto_id')->constrained('productos')->restrictOnDelete();
            $table->string('descripcion');                    // copia de productos.nombre
            $table->string('unidad', 20);                     // App\Enums\UnidadMedida
            $table->decimal('cantidad', 12, 3);
            $table->decimal('precio_unitario', 12, 2);
            $table->string('afectacion_igv', 20)->default('gravado'); // App\Enums\AfectacionIgv
            $table->decimal('igv', 12, 2)->default(0);
            $table->decimal('subtotal', 12, 2);               // cantidad * precio_unitario
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('detalle_ventas');
    }
};
