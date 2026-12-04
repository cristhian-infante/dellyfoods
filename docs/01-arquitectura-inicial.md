# Documentación Técnica: Arquitectura y Configuración Inicial — Proyecto TIENDA

**Fecha:** 1 de diciembre de 2026  
**Estado:** Entorno base configurado y validado (Backend ↔ Frontend + UI)

---

## 1. Arquitectura General
El sistema **TIENDA** se diseñó bajo una **arquitectura desacoplada** dividida en dos proyectos independientes dentro de un mismo directorio raíz (`C:\xampp\htdocs\TIENDA`), permitiendo escalar o reemplazar el frontend en el futuro sin afectar la lógica de negocio ni la base de datos:

```text
TIENDA/
├── backend/    # API REST en Laravel + PostgreSQL
└── frontend/   # SPA en React + TypeScript + Vite + shadcn/ui
```

| Capa | Tecnología / Herramienta | Puerto / Ubicación | Rol en el sistema |
| :--- | :--- | :--- | :--- |
| **Backend** | PHP / Laravel (API REST) | `http://localhost:8000` | Lógica de negocio, endpoints JSON, autenticación y acceso a datos |
| **Base de Datos** | PostgreSQL (`tienda_v1`) | `127.0.0.1:5432` | Persistencia relacional de datos |
| **Frontend** | React + TypeScript + Vite | `http://localhost:5173` | Interfaz de usuario (SPA) |
| **Estilos y UI** | Tailwind CSS + shadcn/ui | `frontend/src/components/ui/` | Sistema de diseño y componentes reutilizables |

---

## 2. Configuración del Backend (`backend/`)

### 2.1. Base de Datos (`.env`)
Se configuró la conexión principal hacia PostgreSQL en el archivo `backend/.env`:
* **Motor (`DB_CONNECTION`):** `pgsql`
* **Host y Puerto:** `127.0.0.1:5432`
* **Base de datos (`DB_DATABASE`):** `tienda_v1`
* **Usuario (`DB_USERNAME`):** `postgres`

### 2.2. API y Prueba de Conectividad
* Se habilitó el enrutamiento API (`routes/api.php`) mediante `php artisan install:api` y se configuró CORS (`config/cors.php`) para permitir peticiones desde el servidor de desarrollo de Vite (`http://localhost:5173`).
* Se creó el endpoint de verificación `GET /api/ping` respondiendo en formato JSON:
  ```json
  {
    "status": "ok",
    "app": "Tienda API"
  }
  ```
* **Comando de ejecución:** `php artisan serve`

---

## 3. Configuración del Frontend (`frontend/`)

### 3.1. Stack Base y Alias de Rutas
Se inicializó el proyecto con **Vite + React + TypeScript** y se configuró el alias `@/*` apuntando a `./src/*` tanto en TypeScript como en el empaquetador:
* **`tsconfig.json` y `tsconfig.app.json`:** se agregaron `"baseUrl": "."` y `"paths": { "@/*": ["./src/*"] }`.
* **`vite.config.ts`:** se integraron los plugins `@vitejs/plugin-react` y `@tailwindcss/vite`, junto con `resolve.alias` usando `path.resolve(__dirname, "./src")`.
* **Comando de ejecución:** `npm run dev`

### 3.2. Integración de Tailwind CSS y shadcn/ui
* Se configuró Tailwind CSS en `src/index.css` mediante `@import "tailwindcss";`.
* Se inicializó `shadcn/ui` (`npx shadcn@latest init`), generando la estructura base en `src/lib/` y `src/components/ui/`.
* Se instaló y verificó el primer componente UI (`npx shadcn@latest add button` → `src/components/ui/button.tsx`), renderizando correctamente en `src/App.tsx`.

---

## 4. Validaciones Realizadas
1. **Servidor Backend:** Respuesta exitosa HTTP 200 en `http://localhost:8000/api/ping` con carga útil JSON válida.
2. **Comunicación Frontend ↔ Backend:** Petición `fetch` desde `http://localhost:5173` hacia `http://localhost:8000/api/ping` resuelta sin bloqueos de CORS, mostrando el estado de conexión en pantalla.
3. **Renderizado de UI:** Compilación limpia de alias `@/components/ui/button` y estilos aplicados con Tailwind CSS en `http://localhost:5173`.

---

## 5. Próximos Pasos Recomendados
* **Autenticación:** Configurar Laravel Sanctum (tokens Bearer o cookies SPA) y crear la vista de Login en React con componentes `Card`, `Input`, `Label` y `Button`.
* **Cliente HTTP centralizado:** Crear `src/api/axios.ts` con `VITE_API_URL=http://localhost:8000/api` e interceptores de sesión.
* **Modelado de Negocio:** Crear migraciones, modelos y controladores API para los módulos principales de la tienda (Categorías, Productos, Clientes y Ventas).