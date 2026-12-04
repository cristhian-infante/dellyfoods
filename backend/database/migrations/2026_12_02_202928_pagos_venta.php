<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Pagos de una venta (puede pagarse con varios medios: parte efectivo, parte Yape).
 * `monto` es lo aplicado a la venta; en efectivo se guarda lo recibido y el vuelto.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pagos_venta', function (Blueprint $table) {
            $table->id();
            $table->foreignId('venta_id')->constrained('ventas')->cascadeOnDelete();
            $table->foreignId('sesion_caja_id')->constrained('sesiones_caja')->restrictOnDelete();
            $table->string('metodo_pago', 20); // App\Enums\MetodoPago
            $table->decimal('monto', 12, 2);
            $table->decimal('monto_recibido', 12, 2)->nullable();
            $table->decimal('vuelto', 12, 2)->default(0);
            $table->string('codigo_operacion', 50)->nullable();
            $table->timestamp('codigo_operacion_actualizado_en')->nullable();
            $table->foreignId('codigo_operacion_actualizado_por')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pagos_venta');
    }
};
