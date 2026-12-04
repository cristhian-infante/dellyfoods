<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Catálogo único de productos (terminados e insumos), compartido por todas las sucursales.
 * El stock por sucursal vive en `stock_sucursales`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('productos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('categoria_id')->constrained('categorias')->restrictOnDelete();
            $table->string('sku', 50)->unique();
            $table->string('codigo_barras', 50)->nullable()->unique();
            $table->string('nombre');
            $table->text('descripcion')->nullable();
            $table->string('tipo', 30);                                   // App\Enums\TipoProducto
            $table->string('unidad', 20);                                 // App\Enums\UnidadMedida
            $table->string('afectacion_igv', 20)->default('gravado');     // App\Enums\AfectacionIgv
            $table->decimal('precio_venta', 12, 2)->default(0);           // incluye IGV
            $table->decimal('precio_costo', 12, 4)->default(0);
            $table->decimal('stock_minimo', 12, 3)->default(0);
            $table->boolean('activo')->default(true);
            $table->timestamps();

            $table->index(['tipo', 'activo']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('productos');
    }
};
