<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Kardex: historial inmutable de entradas y salidas por sucursal y producto.
 * `referencia_tipo`/`referencia_id` apuntan al documento origen (venta, compra, producción, traslado...).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('movimientos_inventario', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sucursal_id')->constrained('sucursales')->restrictOnDelete();
            $table->foreignId('producto_id')->constrained('productos')->restrictOnDelete();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->string('tipo', 20);    // App\Enums\TipoMovimientoInventario
            $table->string('motivo', 30);  // App\Enums\MotivoMovimientoInventario
            $table->decimal('cantidad', 12, 3);
            $table->decimal('saldo_posterior', 12, 3);
            $table->decimal('costo_unitario', 12, 4)->nullable();
            $table->string('referencia_tipo', 50)->nullable();
            $table->unsignedBigInteger('referencia_id')->nullable();
            $table->text('observaciones')->nullable();
            $table->timestamps();

            $table->index(['sucursal_id', 'producto_id', 'created_at']);
            $table->index(['referencia_tipo', 'referencia_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('movimientos_inventario');
    }
};
