<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Compras: crédito simple (vencimiento + marcar pagada), pago desde la caja y anulación.
 * El comprobante del proveedor solo es único entre compras registradas (una anulada
 * se puede volver a registrar con el mismo número).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('compras', function (Blueprint $table) {
            $table->date('fecha_vencimiento')->nullable()->after('fecha_compra');
            $table->boolean('pagado_desde_caja')->default(false)->after('metodo_pago');
            $table->timestamp('pagada_en')->nullable()->after('estado');
            $table->foreignId('pagada_por')->nullable()->after('pagada_en')->constrained('users')->restrictOnDelete();
            $table->timestamp('anulada_en')->nullable()->after('pagada_por');
            $table->foreignId('anulada_por')->nullable()->after('anulada_en')->constrained('users')->restrictOnDelete();
            $table->string('motivo_anulacion')->nullable()->after('anulada_por');

            $table->dropUnique('compras_comprobante_unico');
        });

        DB::statement(
            "CREATE UNIQUE INDEX compras_comprobante_unico ON compras (proveedor_id, tipo_comprobante, serie_comprobante, numero_comprobante) WHERE estado = 'registrada'"
        );
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS compras_comprobante_unico');

        Schema::table('compras', function (Blueprint $table) {
            $table->dropConstrainedForeignId('pagada_por');
            $table->dropConstrainedForeignId('anulada_por');
            $table->dropColumn(['fecha_vencimiento', 'pagado_desde_caja', 'pagada_en', 'anulada_en', 'motivo_anulacion']);
            $table->unique(['proveedor_id', 'tipo_comprobante', 'serie_comprobante', 'numero_comprobante'], 'compras_comprobante_unico');
        });
    }
};
