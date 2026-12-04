<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CajaController;
use App\Http\Controllers\Api\CategoriaController;
use App\Http\Controllers\Api\ClienteController;
use App\Http\Controllers\Api\CompraController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\EmpresaController;
use App\Http\Controllers\Api\GastoController;
use App\Http\Controllers\Api\InventarioController;
use App\Http\Controllers\Api\ProduccionController;
use App\Http\Controllers\Api\ProductoController;
use App\Http\Controllers\Api\ProveedorController;
use App\Http\Controllers\Api\RecetaController;
use App\Http\Controllers\Api\ReporteController;
use App\Http\Controllers\Api\SeguridadController;
use App\Http\Controllers\Api\SucursalController;
use App\Http\Controllers\Api\UsuarioController;
use App\Http\Controllers\Api\VentaController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function () {
    Route::post('/login', [AuthController::class, 'login']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
    });
});

Route::middleware('auth:sanctum')->group(function () {
    // Resumen del día (cada bloque depende de los permisos del usuario).
    Route::get('/dashboard', [DashboardController::class, 'index'])->middleware('permission:dashboard.ver');

    // Catálogos de apoyo (cualquier usuario autenticado).
    Route::get('/sucursales', [SucursalController::class, 'index']);
    Route::get('/categorias', [CategoriaController::class, 'index']);
    // Datos del emisor (se imprimen en los comprobantes).
    Route::get('/empresa', [EmpresaController::class, 'show']);
    Route::put('/empresa', [EmpresaController::class, 'update'])->middleware('permission:configuracion.gestionar');
    Route::put('/sucursales/{sucursal}', [SucursalController::class, 'update'])->middleware('permission:configuracion.gestionar');

    // Consulta de productos y kardex.
    Route::middleware('permission:inventario.ver|productos.gestionar')->group(function () {
        Route::get('/productos', [ProductoController::class, 'index']);
        Route::get('/productos/codigo/{codigo}', [ProductoController::class, 'porCodigo'])->where('codigo', '[^/]+');
        Route::get('/productos/{producto}', [ProductoController::class, 'show']);
        Route::get('/productos/{producto}/movimientos', [InventarioController::class, 'movimientos']);
    });

    // Mantenimiento del catálogo.
    Route::middleware('permission:productos.gestionar')->group(function () {
        Route::post('/categorias', [CategoriaController::class, 'store']);
        Route::put('/categorias/{categoria}', [CategoriaController::class, 'update']);
        Route::delete('/categorias/{categoria}', [CategoriaController::class, 'destroy']);
        Route::post('/productos', [ProductoController::class, 'store']);
        Route::put('/productos/{producto}', [ProductoController::class, 'update']);
        Route::patch('/productos/{producto}/estado', [ProductoController::class, 'cambiarEstado']);
    });

    // Ajustes manuales de stock.
    Route::post('/productos/{producto}/ajustes', [InventarioController::class, 'ajustar'])
        ->middleware('permission:inventario.ajustar');

    // Caja (una por turno y sucursal).
    Route::get('/caja/actual', [CajaController::class, 'actual'])
        ->middleware('permission:caja.abrir|caja.cerrar|caja.ver_sucursal|caja.ver_todas_sucursales|ventas.cobrar');
    Route::post('/caja/abrir', [CajaController::class, 'abrir'])->middleware('permission:caja.abrir');
    Route::post('/caja/{sesion}/cerrar', [CajaController::class, 'cerrar'])->middleware('permission:caja.cerrar');
    Route::middleware('permission:caja.ver_sucursal|caja.ver_todas_sucursales')->group(function () {
        Route::get('/caja/sesiones', [CajaController::class, 'index']);
        Route::get('/caja/sesiones/{sesion}', [CajaController::class, 'show']);
    });

    // Ventas: el vendedor arma el pedido, el cajero lo cobra.
    Route::middleware('permission:ventas.crear_pedido|ventas.cobrar|ventas.anular')->group(function () {
        Route::get('/ventas', [VentaController::class, 'index']);
        Route::get('/ventas/{venta}', [VentaController::class, 'show']);
    });
    Route::post('/ventas', [VentaController::class, 'store'])->middleware('permission:ventas.crear_pedido');
    Route::post('/ventas/{venta}/cobrar', [VentaController::class, 'cobrar'])->middleware('permission:ventas.cobrar');
    // El controlador permite al vendedor cancelar su propio pedido pendiente; lo demás exige ventas.anular.
    Route::post('/ventas/{venta}/anular', [VentaController::class, 'anular'])
        ->middleware('permission:ventas.crear_pedido|ventas.anular');
    Route::patch('/pagos/{pago}/codigo-operacion', [VentaController::class, 'actualizarCodigoOperacion'])
        ->middleware('permission:ventas.actualizar_codigo_operacion');

    // Clientes (búsqueda al cobrar).
    Route::get('/clientes', [ClienteController::class, 'index'])->middleware('permission:ventas.cobrar|clientes.gestionar');
    Route::middleware('permission:clientes.gestionar')->group(function () {
        Route::post('/clientes', [ClienteController::class, 'store']);
        Route::put('/clientes/{cliente}', [ClienteController::class, 'update']);
    });

    // Compras y proveedores.
    Route::middleware('permission:compras.gestionar')->group(function () {
        Route::get('/proveedores', [ProveedorController::class, 'index']);
        Route::post('/proveedores', [ProveedorController::class, 'store']);
        Route::put('/proveedores/{proveedor}', [ProveedorController::class, 'update']);
        Route::patch('/proveedores/{proveedor}/estado', [ProveedorController::class, 'cambiarEstado']);

        Route::get('/compras', [CompraController::class, 'index']);
        Route::post('/compras', [CompraController::class, 'store']);
        Route::get('/compras/{compra}', [CompraController::class, 'show']);
        Route::post('/compras/{compra}/pagar', [CompraController::class, 'pagar']);
        Route::post('/compras/{compra}/anular', [CompraController::class, 'anular']);
    });

    // Producción: recetas y órdenes por turno (borrador → completada).
    Route::middleware('permission:produccion.gestionar')->group(function () {
        Route::get('/recetas', [RecetaController::class, 'index']);
        Route::post('/recetas', [RecetaController::class, 'store']);
        Route::get('/recetas/{receta}', [RecetaController::class, 'show']);
        Route::put('/recetas/{receta}', [RecetaController::class, 'update']);
        Route::patch('/recetas/{receta}/estado', [RecetaController::class, 'cambiarEstado']);

        Route::get('/producciones', [ProduccionController::class, 'index']);
        Route::post('/producciones', [ProduccionController::class, 'store']);
        Route::get('/producciones/{produccion}', [ProduccionController::class, 'show']);
        Route::put('/producciones/{produccion}', [ProduccionController::class, 'update']);
        Route::post('/producciones/{produccion}/completar', [ProduccionController::class, 'completar']);
        Route::post('/producciones/{produccion}/anular', [ProduccionController::class, 'anular']);
    });

    // Trabajadores: solo el gerente general.
    Route::middleware('permission:usuarios.gestionar')->group(function () {
        Route::get('/usuarios', [UsuarioController::class, 'index']);
        Route::post('/usuarios', [UsuarioController::class, 'store']);
        Route::put('/usuarios/{usuario}', [UsuarioController::class, 'update']);
        Route::patch('/usuarios/{usuario}/estado', [UsuarioController::class, 'cambiarEstado']);
        Route::post('/usuarios/{usuario}/password', [UsuarioController::class, 'restablecerPassword']);
    });

    // Seguridad: permisos de cada rol y sesiones activas (solo el gerente).
    Route::middleware('permission:configuracion.gestionar')->prefix('seguridad')->group(function () {
        Route::get('/roles', [SeguridadController::class, 'roles']);
        Route::put('/roles/{rol}', [SeguridadController::class, 'actualizarRol']);
        Route::get('/sesiones', [SeguridadController::class, 'sesiones']);
        Route::delete('/sesiones/{sesion}', [SeguridadController::class, 'cerrarSesion'])->whereNumber('sesion');
    });

    // Reportes: gerente (todas las sucursales) y supervisor (la suya).
    Route::middleware('permission:reportes.ver_sucursal|reportes.ver_todas_sucursales')->group(function () {
        Route::get('/reportes/ventas', [ReporteController::class, 'ventas']);
        Route::get('/reportes/ventas/excel', [ReporteController::class, 'ventasExcel']);
    });

    // Gastos: el cajero registra; anular solo gerente/supervisor.
    Route::middleware('permission:gastos.gestionar|gastos.registrar')->group(function () {
        Route::get('/gastos', [GastoController::class, 'index']);
        Route::post('/gastos', [GastoController::class, 'store']);
    });
    Route::post('/gastos/{gasto}/anular', [GastoController::class, 'anular'])
        ->middleware('permission:gastos.gestionar');
});
