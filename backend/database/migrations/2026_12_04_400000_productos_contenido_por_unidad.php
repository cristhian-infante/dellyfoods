<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Contenido de cada unidad del producto (ej. 1 saco = 50 kg). El stock sigue en la unidad
 * del producto; el contenido sirve para trabajar recetas y producción en kg, g, lt, ml o und.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('productos', function (Blueprint $table) {
            $table->decimal('contenido_cantidad', 12, 3)->nullable()->after('unidad');
            $table->string('contenido_unidad', 10)->nullable()->after('contenido_cantidad');
        });
    }

    public function down(): void
    {
        Schema::table('productos', function (Blueprint $table) {
            $table->dropColumn(['contenido_cantidad', 'contenido_unidad']);
        });
    }
};
