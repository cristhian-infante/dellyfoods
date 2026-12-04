<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Saldo actual de cada producto en cada sucursal.
 * Solo debe modificarse junto con un registro en `movimientos_inventario` (misma transacción).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stock_sucursales', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sucursal_id')->constrained('sucursales')->restrictOnDelete();
            $table->foreignId('producto_id')->constrained('productos')->restrictOnDelete();
            $table->decimal('cantidad', 12, 3)->default(0);
            $table->timestamps();

            $table->unique(['sucursal_id', 'producto_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_sucursales');
    }
};
