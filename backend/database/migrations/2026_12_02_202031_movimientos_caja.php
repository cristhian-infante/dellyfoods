<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Todo ingreso o egreso de dinero de una sucursal (efectivo y medios digitales).
 * `referencia_tipo`/`referencia_id` apuntan al documento origen (venta, compra, gasto...).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('movimientos_caja', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sesion_caja_id')->nullable()->constrained('sesiones_caja')->restrictOnDelete();
            $table->foreignId('sucursal_id')->constrained('sucursales')->restrictOnDelete();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->string('tipo', 20);        // App\Enums\TipoMovimientoCaja
            $table->string('categoria', 30);   // App\Enums\CategoriaMovimientoCaja
            $table->string('metodo_pago', 20); // App\Enums\MetodoPago
            $table->decimal('monto', 12, 2);
            $table->string('codigo_operacion', 50)->nullable();
            $table->string('referencia_tipo', 50)->nullable();
            $table->unsignedBigInteger('referencia_id')->nullable();
            $table->string('descripcion')->nullable();
            $table->timestamps();

            $table->index(['sucursal_id', 'created_at']);
            $table->index(['referencia_tipo', 'referencia_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('movimientos_caja');
    }
};
