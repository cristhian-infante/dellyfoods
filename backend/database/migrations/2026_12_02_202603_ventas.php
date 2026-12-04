<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Venta / comprobante. Flujo: el vendedor crea el pedido (pendiente_cobro, sin número),
 * el cajero cobra y en ese momento se asigna serie y número (pagada, emitida_en).
 * Los datos del cliente se copian al momento de emitir para que el comprobante no cambie.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ventas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sucursal_id')->constrained('sucursales')->restrictOnDelete();
            $table->foreignId('sesion_caja_id')->nullable()->constrained('sesiones_caja')->restrictOnDelete();
            $table->foreignId('vendedor_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('cajero_id')->nullable()->constrained('users')->restrictOnDelete();

            // Comprobante
            $table->string('tipo_comprobante', 20);   // App\Enums\TipoComprobanteVenta
            $table->foreignId('serie_comprobante_id')->nullable()->constrained('series_comprobante')->restrictOnDelete();
            $table->string('serie', 4)->nullable();
            $table->unsignedInteger('numero')->nullable();
            $table->char('moneda', 3)->default('PEN');

            // Cliente (copia al momento de emitir)
            $table->foreignId('cliente_id')->nullable()->constrained('clientes')->restrictOnDelete();
            $table->string('cliente_doc_tipo', 20)->nullable(); // App\Enums\TipoDocumentoIdentidad
            $table->string('cliente_doc_numero', 20)->nullable();
            $table->string('cliente_nombre')->default('CLIENTES VARIOS');
            $table->string('cliente_direccion')->nullable();

            // Importes
            $table->decimal('op_gravada', 12, 2)->default(0);
            $table->decimal('op_exonerada', 12, 2)->default(0);
            $table->decimal('op_inafecta', 12, 2)->default(0);
            $table->decimal('igv', 12, 2)->default(0);
            $table->decimal('descuento', 12, 2)->default(0);
            $table->decimal('total', 12, 2);

            // Estado
            $table->string('estado', 20)->default('pendiente_cobro'); // App\Enums\EstadoVenta
            $table->timestamp('emitida_en')->nullable();
            $table->timestamp('anulada_en')->nullable();
            $table->foreignId('anulada_por')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('motivo_anulacion')->nullable();
            $table->text('observaciones')->nullable();
            $table->timestamps();

            $table->unique(['tipo_comprobante', 'serie', 'numero']);
            $table->index(['sucursal_id', 'estado']);
            $table->index(['sucursal_id', 'emitida_en']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ventas');
    }
};
