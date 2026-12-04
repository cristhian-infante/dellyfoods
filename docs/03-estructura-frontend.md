# Estructura y Buenas Prácticas del Frontend — Proyecto TIENDA

**Fecha:** 3 de diciembre de 2026
**Estado:** Frontend reorganizado por módulos (features), con layout único, rutas lazy y permisos. Verificado con `tsc` (modo `strict`), `vite build`, `oxlint` y pruebas en el navegador.

---

## 1. Estructura de carpetas

```text
frontend/src/
├── main.tsx                  # Punto de entrada
├── App.tsx                   # Proveedores globales (Router + Auth) y rutas
├── index.css                 # Tema Tailwind / shadcn
├── vite-env.d.ts             # Tipos de las variables VITE_*
│
├── routes/
│   ├── paths.ts              # PATHS: todas las URLs de la app (no escribir rutas a mano)
│   └── app-routes.tsx        # Árbol de rutas, lazy loading y permisos por ruta
│
├── config/
│   └── navigation.tsx        # Menú lateral (con permisos) + breadcrumb
│
├── components/
│   ├── ui/                   # Componentes shadcn (generados, no editar a mano)
│   ├── layout/               # AppLayout, AppHeader, AppSidebar, NavMain, NavUser
│   └── shared/               # Reutilizables entre módulos: PageHeader, PageLoader
│
├── features/                 # Un folder por módulo del negocio
│   ├── auth/
│   │   ├── api/              # auth-service.ts (llamadas HTTP)
│   │   ├── components/       # login-form, route-guards, can, auth-layout...
│   │   ├── context/          # auth-context.ts + auth-provider.tsx
│   │   ├── hooks/            # use-auth, use-permissions, use-logout
│   │   ├── lib/              # session-storage.ts (localStorage)
│   │   ├── pages/            # login, forgot-password, reset-password
│   │   ├── permissions.ts    # PERMISSIONS y ROLES (espejo del backend)
│   │   └── types.ts
│   ├── dashboard/pages/
│   ├── ventas/pages/
│   ├── caja/pages/
│   ├── productos/pages/
│   ├── compras/pages/
│   ├── produccion/pages/
│   ├── gastos/pages/
│   ├── reportes/pages/
│   ├── proveedores/pages/
│   ├── configuracion/pages/  # general, personal (trabajadores), seguridad
│   └── errores/pages/        # 403 (forbidden) y 404 (not found)
│
├── hooks/use-mobile.ts       # Hook de shadcn (lo usa el sidebar)
└── lib/
    ├── http.ts               # Cliente Axios único + getApiErrorMessage()
    ├── config.ts             # APP_CONFIG (lee las variables VITE_*)
    ├── initials.ts
    └── utils.ts              # cn() para clases de Tailwind
```

### Cómo crecer un módulo
Cuando se implemente, por ejemplo, Ventas:

```text
features/ventas/
├── api/ventas-service.ts      # llamadas a /api/ventas
├── components/                # VentaForm, VentasTable, CobroDialog...
├── hooks/                     # useVentas, useCrearVenta...
├── types.ts                   # Venta, DetalleVenta...
└── pages/ventas-page.tsx      # solo compone los componentes
```

Un módulo **no importa archivos internos de otro módulo**. Lo que se comparte va en `components/shared`, `lib` o `hooks`.

---

## 2. Convenciones

| Tema | Regla |
| :--- | :--- |
| **Nombres de archivo** | `kebab-case` (igual que shadcn): `login-form.tsx`, `use-auth.ts`. Componentes exportados en `PascalCase`. |
| **Imports** | Siempre con alias `@/` (nunca `../../`). Orden: librerías externas → `@/…`. |
| **Rutas** | Usar `PATHS.ventas`, nunca `"/ventas"` escrito a mano. |
| **Páginas** | `export default` (lo requiere `lazy()`). Usan `<PageHeader>` y **no** incluyen sidebar ni header: eso lo pone `AppLayout`. |
| **HTTP** | Solo a través de `http` (`@/lib/http`). Los errores se muestran con `getApiErrorMessage(error, fallback, campos)`. |
| **Sesión** | Solo `AuthProvider` escribe en localStorage (vía `sessionStorageService`). Los servicios HTTP no guardan nada. |
| **TypeScript** | `strict: true` activado. |

---

## 3. Rutas y layout

- `AppLayout` (sidebar + header con breadcrumb) se monta **una sola vez**; al navegar solo cambia el `<Outlet />`. Antes cada página repetía el sidebar y se volvía a montar en cada navegación.
- **Lazy loading:** cada página y el propio layout privado se descargan bajo demanda. El bundle inicial bajó de **568 kB a 370 kB**; la pantalla de login ya no descarga el sidebar.
- **Rutas de configuración:** `/configuracion/general`, `/configuracion/personal` y `/configuracion/seguridad` (antes `/personal` y `/seguridad` sueltas).
- Ruta inexistente → página **404**.

```text
/                      → redirige a /dashboard
PublicRoute            → /login, /forgot-password, /reset-password
ProtectedRoute
  └── AppLayout
       └── RequirePermission(...) → página del módulo
*                      → 404
```

---

## 4. Autenticación y permisos

### Flujo de sesión
1. `login-form` llama a `authService.login()` y luego a `setSession()` del contexto.
2. Después del login vuelve a la ruta que el usuario intentaba abrir (o a `/dashboard`).
3. Al abrir la app con una sesión guardada, `AuthProvider` llama a `/auth/me` para **refrescar roles y permisos**.
4. **Sesión vencida:** si cualquier petición devuelve `401`, el interceptor limpia la sesión y el `AuthProvider` actualiza su estado, así que las guardas redirigen a `/login`. Antes solo se limpiaba localStorage y la UI seguía "logueada".
5. **Cerrar sesión** revoca el token en el backend (`/auth/logout`) y limpia la sesión local, aunque la API falle.

### Permisos en la UI
- `features/auth/permissions.ts` define `PERMISSIONS` y `ROLES` con tipos (autocompletado y errores de compilación si se escribe mal un permiso). **Debe mantenerse sincronizado con `RolesPermisosSeeder.php`.**
- **Menú:** `NavMain` oculta los módulos sin permiso (un vendedor ve solo Dashboard, Ventas y Productos).
- **Rutas:** `RequirePermission` muestra la página **403** si se entra por URL sin permiso.
- **Elementos sueltos:**

```tsx
import { Can } from "@/features/auth/components/can"
import { PERMISSIONS } from "@/features/auth/permissions"

<Can permission={PERMISSIONS.ventasAnular}>
  <Button variant="destructive">Anular</Button>
</Can>
```

```ts
const { can, canAccess, hasRole } = usePermissions()
can(PERMISSIONS.cajaCerrar)                                  // un permiso
canAccess([PERMISSIONS.ventasCobrar, PERMISSIONS.cajaAbrir]) // cualquiera de la lista
```

> Ocultar en la UI es comodidad, no seguridad: **cada endpoint del backend debe validar el permiso** (middleware `permission:` de Spatie o Policies).

| Módulo | Permiso requerido (cualquiera) |
| :--- | :--- |
| Dashboard | `dashboard.ver` |
| Ventas | `ventas.crear_pedido`, `ventas.cobrar` |
| Caja | `caja.abrir`, `caja.ver_sucursal`, `caja.ver_todas_sucursales` |
| Productos | `inventario.ver`, `productos.gestionar` |
| Compras / Proveedores | `compras.gestionar` |
| Producción | `produccion.gestionar` |
| Gastos | `gastos.gestionar` |
| Reportes | `reportes.ver_sucursal`, `reportes.ver_todas_sucursales` |
| Config. General / Seguridad | `configuracion.gestionar` |
| Config. Trabajadores | `usuarios.gestionar` |

---

## 5. Limpieza realizada

- **Eliminados:** `src/api/axios.ts` (cliente HTTP duplicado y sin uso), `nav-projects.tsx`, `nav-secondary.tsx`, `App.css` y los assets de la plantilla de Vite (`react.svg`, `vite.svg`, `hero.png`).
- **Movidos a `frontend/archive/css/`:** `index copy.css` e `index.css.old` (paletas anteriores del tema; se pueden borrar si ya no sirven).
- **Dependencia retirada:** `@inertiajs/react` (no aplica a esta arquitectura SPA + API).
- Se mantiene `cn`: es el paquete de shadcn que reemplaza a clsx + tailwind-merge.
- `vite.config.ts`: `__dirname` → `import.meta.dirname`.
- Se corrigió el warning de pureza de `auth-layout` y el del `Collapsible` controlado del menú.

---

## 6. Verificación

| Prueba | Resultado |
| :--- | :--- |
| `tsc -b` con `strict` | Sin errores |
| `vite build` | OK, sin aviso de chunk grande |
| `oxlint` | Solo 3 warnings en archivos generados por shadcn |
| `/ventas` sin sesión | Redirige a `/login` |
| Vendedor | Menú con Dashboard, Ventas y Productos; `/compras` muestra 403 |
| Token revocado en el backend | La app limpia la sesión y vuelve a `/login` |
| Gerente | Menú completo; breadcrumb "Configuración › Trabajadores" |
| Navegar por el menú | Sin recargar la página ni volver a montar el sidebar |
| Ruta inexistente | Página 404 |
| Cerrar sesión | Vuelve a `/login` y revoca el token en el backend |

---

## 7. Próximos pasos recomendados

- **TanStack Query** para las peticiones de cada módulo (caché, estados de carga y error, reintentos e invalidación).
- **react-hook-form + zod** para formularios con validación tipada.
- Implementar los módulos reales empezando por **Productos** (ya existe `/api/productos/stock`).
- Proteger los endpoints del backend con el middleware de permisos de Spatie.
