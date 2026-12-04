<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Gastos operativos (luz, agua, mantenimiento, planilla...). Si se pagan desde caja
 * generan un egreso en `movimientos_caja`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gastos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sucursal_id')->constrained('sucursales')->restrictOnDelete();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('sesion_caja_id')->nullable()->constrained('sesiones_caja')->restrictOnDelete();
            $table->string('categoria', 30);    // App\Enums\CategoriaGasto
            $table->string('metodo_pago', 20);  // App\Enums\MetodoPago
            $table->decimal('monto', 12, 2);
            $table->date('fecha_gasto');
            $table->string('numero_comprobante', 30)->nullable();
            $table->text('descripcion')->nullable();
            $table->timestamps();

            $table->index(['sucursal_id', 'fecha_gasto']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('gastos');
    }
};
