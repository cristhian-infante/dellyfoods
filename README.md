# DELLY FOODS

Sistema de tienda para embutidos, panes y tortas, con 2 sucursales: ventas y caja, productos e inventario, compras, producción, gastos, trabajadores, dashboard, reportes y seguridad.

- `backend/`: API en Laravel 13 (PostgreSQL, Sanctum y permisos con Spatie).
- `frontend/`: React 19 + TypeScript + Vite + Tailwind.
- `docs/`: documentación por módulo; empieza por [01-arquitectura-inicial.md](docs/01-arquitectura-inicial.md).

## Puesta en marcha

Backend:

```bash
cd backend
composer install
cp .env.example .env   # configurar la base de datos
php artisan key:generate
php artisan migrate --seed
php artisan serve
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Tests del backend: `php artisan test`.
