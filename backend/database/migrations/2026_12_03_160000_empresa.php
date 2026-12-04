<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Datos del emisor que salen en los comprobantes impresos (una sola fila).
 * Cada sucursal aporta su propia dirección y teléfono.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('empresa', function (Blueprint $table) {
            $table->id();
            $table->string('ruc', 11);
            $table->string('razon_social');
            $table->string('nombre_comercial')->nullable();
            $table->string('direccion_fiscal')->nullable();
            $table->string('telefono', 30)->nullable();
            $table->string('correo')->nullable();
            // Texto al pie del ticket (ej. "Gracias por su compra").
            $table->string('mensaje_comprobante', 255)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('empresa');
    }
};
