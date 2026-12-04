<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Gastos: si el efectivo salió de la caja abierta y la anulación (con motivo)
 * en lugar de borrar.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('gastos', function (Blueprint $table) {
            $table->boolean('pagado_desde_caja')->default(false)->after('metodo_pago');
            $table->timestamp('anulado_en')->nullable()->after('descripcion');
            $table->foreignId('anulado_por')->nullable()->after('anulado_en')
                ->constrained('users')->restrictOnDelete();
            $table->string('motivo_anulacion')->nullable()->after('anulado_por');
        });
    }

    public function down(): void
    {
        Schema::table('gastos', function (Blueprint $table) {
            $table->dropConstrainedForeignId('anulado_por');
            $table->dropColumn(['pagado_desde_caja', 'anulado_en', 'motivo_anulacion']);
        });
    }
};
