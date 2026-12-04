# Módulo Trabajadores

Usuarios del sistema: quién puede ingresar, con qué **rol** y en qué **sucursal**. Pantalla: **Configuración → Trabajadores** (`/configuracion/personal`).

Solo el **gerente general** (permiso `usuarios.gestionar`). Los trabajadores **no se eliminan** (tienen ventas, cajas, gastos… a su nombre): se **desactivan**.

## Roles

| Rol | Sucursal | Hace |
|---|---|---|
| Gerente general | Ninguna (todas) | Todo, incluido administrar trabajadores. |
| Supervisor | Una | Administra su sucursal: caja, compras, producción, gastos, anulaciones. |
| Cajero | Una | Abre/cierra caja, cobra pedidos, registra gastos. |
| Vendedor | Una | Arma pedidos en el punto de venta. |
| Producción | Una | Recetas y órdenes de producción. |

Al elegir **gerente general** la sucursal queda en “Todas las sucursales” (el backend guarda `sucursal_id = null` aunque se envíe otra).

## Alta

- Nombres (obligatorio), apellidos, **usuario para ingresar** (se guarda en MAYÚSCULAS; solo letras, números, `.`, `-`, `_`; único), rol, sucursal.
- **Contraseña**: la pone el gerente (mínimo 6). Botón **Generar** crea una de 8 caracteres fácil de dictar (sin 0/O, 1/l/I) y la muestra. El gerente se la comunica al trabajador en persona.
- Documento opcional (DNI de 8 dígitos, CE, pasaporte…; único), teléfono, dirección.
- **Correo opcional** (único si se indica). Se ingresa con el usuario, no con el correo.

## Editar

- Mismos campos, **sin contraseña** (se cambia con *Restablecer contraseña*).
- Si cambia el **rol o la sucursal**, se cierran sus sesiones abiertas: al volver a ingresar carga sus nuevos permisos.
- **Tu propio** rol y sucursal no se pueden cambiar (perderías el acceso): lo hace otro gerente.
- Los DNI antiguos que no tienen 8 dígitos no bloquean la edición; la regla de 8 dígitos se aplica si el DNI es nuevo o cambia.

## Activar / desactivar (interruptor en la lista)

- Desactivar **cierra su sesión de inmediato** y ya no puede ingresar (“Tu usuario se encuentra inactivo”).
- No puedes desactivarte a ti mismo (el interruptor aparece bloqueado en tu fila, marcada **Tú**).
- Siempre debe quedar **al menos un gerente general activo**: no se puede desactivar ni quitarle el rol al último.

## Restablecer contraseña (ícono de llave)

El gerente pone una contraseña nueva (o la genera) y se la comunica. Se cierran las sesiones abiertas de ese trabajador (si es la tuya, solo las otras).

## Lista

- Búsqueda por nombre, apellido, usuario o documento; filtros por rol, sucursal y estado (activos por defecto).
- **Último ingreso**: fecha del último inicio de sesión (`users.ultimo_ingreso_en`, se registra en el login). “Nunca” si aún no ingresó desde que existe este dato.

## API

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/usuarios?q&rol&sucursal_id&estado&page&per_page` | Lista paginada. |
| POST | `/api/usuarios` | Alta (con `password`). |
| PUT | `/api/usuarios/{id}` | Edición (`password` prohibido). |
| PATCH | `/api/usuarios/{id}/estado` | `{ activo }`. |
| POST | `/api/usuarios/{id}/password` | `{ password }`. |

## Archivos

- Backend: `UsuarioController`, `UsuarioRequest`, `UsuarioResource`; `AuthController::login` registra `ultimo_ingreso_en`; migraciones `2026_12_05_100000_users_email_opcional` y `2026_12_05_200000_users_ultimo_ingreso`; tests en `tests/Feature/UsuariosApiTest.php`.
- Frontend: `features/trabajadores/*` (`trabajador-form-dialog`, `restablecer-password-dialog`, `password-input`, hooks y servicio) y `features/configuracion/pages/personal-page.tsx`.

Siguiente: [Dashboard](11-dashboard.md).
