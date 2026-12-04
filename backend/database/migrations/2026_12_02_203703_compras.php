<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Compra de insumos o mercadería. Al registrarse genera entradas de inventario
 * y, si se paga al contado desde caja, un egreso en `movimientos_caja`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('compras', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sucursal_id')->constrained('sucursales')->restrictOnDelete();
            $table->foreignId('proveedor_id')->nullable()->constrained('proveedores')->restrictOnDelete();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('sesion_caja_id')->nullable()->constrained('sesiones_caja')->restrictOnDelete();
            $table->string('tipo_comprobante', 20);              // App\Enums\TipoComprobanteCompra
            $table->string('serie_comprobante', 10)->nullable();
            $table->string('numero_comprobante', 20)->nullable();
            $table->string('condicion_pago', 20)->default('contado'); // App\Enums\CondicionPago
            $table->string('metodo_pago', 20)->nullable();       // App\Enums\MetodoPago (null si es a crédito)
            $table->decimal('subtotal', 12, 2)->default(0);
            $table->decimal('igv', 12, 2)->default(0);
            $table->decimal('total', 12, 2);
            $table->date('fecha_compra');
            $table->string('estado', 20)->default('registrada'); // App\Enums\EstadoCompra
            $table->text('observaciones')->nullable();
            $table->timestamps();

            $table->index(['sucursal_id', 'fecha_compra']);
            $table->unique(['proveedor_id', 'tipo_comprobante', 'serie_comprobante', 'numero_comprobante'], 'compras_comprobante_unico');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('compras');
    }
};
