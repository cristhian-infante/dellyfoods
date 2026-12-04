<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Clientes frecuentes y empresas a las que se emite factura.
 * Las ventas sin cliente registrado se emiten como "CLIENTES VARIOS".
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clientes', function (Blueprint $table) {
            $table->id();
            $table->string('tipo_documento', 20)->nullable(); // App\Enums\TipoDocumentoIdentidad
            $table->string('numero_documento', 20)->nullable();
            $table->string('nombre');                         // nombre completo o razón social
            $table->string('direccion')->nullable();          // obligatoria para factura
            $table->string('telefono', 20)->nullable();
            $table->string('correo')->nullable();
            $table->boolean('activo')->default(true);
            $table->timestamps();

            $table->unique(['tipo_documento', 'numero_documento']);
            $table->index('nombre');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('clientes');
    }
};
