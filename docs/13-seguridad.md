# Seguridad: roles, permisos y sesiones

Pantalla `/configuracion/seguridad`, solo para el gerente (`configuracion.gestionar`). Tiene dos pestañas.

## Roles y permisos

Los 5 roles son fijos: Gerente general, Supervisor, Cajero, Vendedor y Producción. Lo que se edita es qué permisos tiene cada uno. Hay una pestaña por rol con sus permisos agrupados por módulo, un interruptor por permiso y los botones Guardar o Descartar.

- **Gerente general:** está bloqueado y siempre tiene todos los permisos, para que nunca se pierda el acceso a la administración.
- **Siempre activo (`dashboard.ver`):** lo tienen todos los roles, porque el Dashboard es la pantalla de inicio.
- **Solo gerente:** `usuarios.gestionar`, `configuracion.gestionar`, `caja.ver_todas_sucursales` y `reportes.ver_todas_sucursales` no se pueden dar a otros roles. Así nadie puede darse más acceso del que tiene.
- **Cuándo rigen los cambios:** el backend los aplica apenas se guardan, porque revisa los permisos en cada petición. El menú del trabajador se actualiza al volver a la pestaña del navegador, ya que se vuelve a pedir `/auth/me`.
- **Permisos sin usar:** el catálogo (`app/Support/CatalogoPermisos.php`) define el grupo, el texto y el bloqueo de cada permiso. Los permisos del seeder que aún no se usan (`auditoria.editar_operacion_pasada`, `traslados.gestionar`) no se muestran ni se tocan.
- **Seeder:** `RolesPermisosSeeder` ya no pisa lo editado.
  - Un rol nuevo recibe su lista completa.
  - Un rol que ya existe solo recibe los permisos recién creados que le correspondan.
  - El gerente se sincroniza siempre con todos.

Para agregar un permiso nuevo:

1. Agregarlo en `RolesPermisosSeeder`.
2. Agregarlo en `CatalogoPermisos`.
3. Agregarlo en `frontend/src/features/auth/permissions.ts`.
4. Ejecutar `php artisan db:seed --class=RolesPermisosSeeder`.

## Sesiones activas

Lista cada sesión abierta (token de Sanctum) con estos datos: trabajador, rol, sucursal, dispositivo (navegador y sistema), IP, inicio y última actividad. Se actualiza cada minuto.

- **Cerrar una sesión:** el botón Cerrar, con confirmación, borra el token, y esa persona tiene que volver a ingresar. Sirve, por ejemplo, ante un equipo perdido. La sesión propia no se cierra desde aquí: se usa "Cerrar sesión" del menú.
- **Datos del dispositivo:** la IP y el navegador se guardan al ingresar, en las columnas `ip` y `user_agent` de `personal_access_tokens`. Las sesiones abiertas antes de este cambio aparecen como "Sin datos".
- **Desactivar a un trabajador** en Trabajadores también cierra todas sus sesiones.

## API

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/seguridad/roles` | Roles con sus permisos y el catálogo de permisos |
| PUT | `/api/seguridad/roles/{rol}` | `{permisos: string[]}`: solo permisos editables; no aplica al gerente |
| GET | `/api/seguridad/sesiones` | Sesiones abiertas |
| DELETE | `/api/seguridad/sesiones/{id}` | Cierra una sesión ajena |

## Archivos

- **Backend:**
  - `app/Support/CatalogoPermisos.php`
  - `app/Http/Controllers/Api/SeguridadController.php`
  - La migración `2026_12_06_100000_personal_access_tokens_dispositivo.php`
  - `AuthController::login`, que guarda la IP y el navegador
  - `RolesPermisosSeeder`
  - Tests: `tests/Feature/SeguridadApiTest.php`
- **Frontend:**
  - `features/seguridad/*`: `types`, `hooks/use-seguridad`, `components/permisos-roles` y `components/sesiones-activas`
  - `features/configuracion/pages/seguridad-page.tsx`
  - `features/auth/context/auth-provider.tsx`, que refresca los permisos al volver a la pestaña
