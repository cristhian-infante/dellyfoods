<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Datos del trabajador: sucursal asignada, documento, usuario de acceso y estado.
 * Los usuarios no se eliminan: se desactivan con `activo = false`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // null = acceso a todas las sucursales (ej. gerente general)
            $table->foreignId('sucursal_id')->nullable()->constrained('sucursales')->restrictOnDelete();
            $table->string('tipo_documento', 20)->nullable(); // App\Enums\TipoDocumentoIdentidad
            $table->string('numero_documento', 20)->nullable()->unique();
            $table->string('apellido')->nullable();
            $table->string('telefono', 20)->nullable();
            $table->string('direccion')->nullable();
            $table->string('username', 50)->nullable()->unique();
            $table->boolean('activo')->default(true);
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('sucursal_id');
            $table->dropUnique(['numero_documento']);
            $table->dropUnique(['username']);
            $table->dropColumn([
                'tipo_documento',
                'numero_documento',
                'apellido',
                'telefono',
                'direccion',
                'username',
                'activo',
            ]);
        });
    }
};
