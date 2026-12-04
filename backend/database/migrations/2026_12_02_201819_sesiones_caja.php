<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Turno de caja de un cajero en una sucursal: apertura, arqueo y cierre.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sesiones_caja', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sucursal_id')->constrained('sucursales')->restrictOnDelete();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->string('turno', 20);                        // App\Enums\Turno
            $table->date('fecha_sesion');
            $table->decimal('monto_inicial', 12, 2);
            $table->decimal('efectivo_declarado', 12, 2)->nullable();
            $table->decimal('efectivo_sistema', 12, 2)->nullable();
            $table->decimal('diferencia_efectivo', 12, 2)->nullable();
            $table->string('estado', 20)->default('abierta');   // App\Enums\EstadoSesionCaja
            $table->timestamp('abierta_en');
            $table->timestamp('cerrada_en')->nullable();
            $table->foreignId('cerrada_por')->nullable()->constrained('users')->restrictOnDelete();
            $table->text('observaciones')->nullable();
            $table->timestamps();

            $table->index(['sucursal_id', 'fecha_sesion']);
        });

        // Un cajero no puede tener dos cajas abiertas a la vez en la misma sucursal.
        DB::statement(
            "CREATE UNIQUE INDEX sesiones_caja_una_abierta_por_usuario
             ON sesiones_caja (sucursal_id, user_id) WHERE estado = 'abierta'"
        );
    }

    public function down(): void
    {
        Schema::dropIfExists('sesiones_caja');
    }
};
