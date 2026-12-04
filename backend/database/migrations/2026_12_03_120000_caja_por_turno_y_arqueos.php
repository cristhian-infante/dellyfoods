<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Caja por turno: una sola sesión abierta por sucursal (antes era una por cajero),
 * y arqueo por método de pago al cerrar (antes solo efectivo).
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('DROP INDEX IF EXISTS sesiones_caja_una_abierta_por_usuario');
        DB::statement(
            "CREATE UNIQUE INDEX sesiones_caja_una_abierta_por_sucursal
             ON sesiones_caja (sucursal_id) WHERE estado = 'abierta'"
        );

        Schema::create('arqueos_caja', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sesion_caja_id')->constrained('sesiones_caja')->restrictOnDelete();
            $table->string('metodo_pago', 20);              // App\Enums\MetodoPago
            $table->decimal('monto_sistema', 12, 2);         // lo que debería haber según los movimientos
            $table->decimal('monto_declarado', 12, 2);       // lo que contó el cajero
            $table->decimal('diferencia', 12, 2);            // declarado - sistema (negativo = faltante)
            $table->timestamps();

            $table->unique(['sesion_caja_id', 'metodo_pago']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('arqueos_caja');

        DB::statement('DROP INDEX IF EXISTS sesiones_caja_una_abierta_por_sucursal');
        DB::statement(
            "CREATE UNIQUE INDEX sesiones_caja_una_abierta_por_usuario
             ON sesiones_caja (sucursal_id, user_id) WHERE estado = 'abierta'"
        );
    }
};
