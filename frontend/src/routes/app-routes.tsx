import { lazy, Suspense } from "react"
import { Navigate, Route, Routes } from "react-router-dom"

import { PageLoader } from "@/components/shared/page-loader"
import {
  ProtectedRoute,
  PublicRoute,
  RequirePermission,
} from "@/features/auth/components/route-guards"
import { PERMISSIONS } from "@/features/auth/permissions"
import { PATHS } from "@/routes/paths"

// Cada página se descarga solo cuando se visita (code splitting).
// El layout privado también es lazy: la pantalla de login no descarga el sidebar.
const AppLayout = lazy(() =>
  import("@/components/layout/app-layout").then((m) => ({ default: m.AppLayout }))
)
const LoginPage = lazy(() => import("@/features/auth/pages/login-page"))
const ForgotPasswordPage = lazy(() => import("@/features/auth/pages/forgot-password-page"))
const ResetPasswordPage = lazy(() => import("@/features/auth/pages/reset-password-page"))

const DashboardPage = lazy(() => import("@/features/dashboard/pages/dashboard-page"))
const VentasPage = lazy(() => import("@/features/ventas/pages/ventas-page"))
const CajaPage = lazy(() => import("@/features/caja/pages/caja-page"))
const ProductosPage = lazy(() => import("@/features/productos/pages/productos-page"))
const ComprasPage = lazy(() => import("@/features/compras/pages/compras-page"))
const ProduccionPage = lazy(() => import("@/features/produccion/pages/produccion-page"))
const GastosPage = lazy(() => import("@/features/gastos/pages/gastos-page"))
const ReportesPage = lazy(() => import("@/features/reportes/pages/reportes-page"))
const ProveedoresPage = lazy(() => import("@/features/proveedores/pages/proveedores-page"))
const ConfiguracionGeneralPage = lazy(() => import("@/features/configuracion/pages/general-page"))
const PersonalPage = lazy(() => import("@/features/configuracion/pages/personal-page"))
const SeguridadPage = lazy(() => import("@/features/configuracion/pages/seguridad-page"))
const NotFoundPage = lazy(() => import("@/features/errores/pages/not-found-page"))

function FullScreenLoader() {
  return (
    <div className="p-6">
      <PageLoader />
    </div>
  )
}

/**
 * Árbol de rutas. Los permisos deben coincidir con los de `config/navigation.tsx`
 * (el menú oculta lo que el usuario no puede ver; aquí se bloquea el acceso por URL).
 */
export function AppRoutes() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <Routes>
        <Route path={PATHS.root} element={<Navigate to={PATHS.dashboard} replace />} />

        {/* Públicas: si ya hay sesión, redirigen al dashboard */}
        <Route element={<PublicRoute />}>
          <Route path={PATHS.login} element={<LoginPage />} />
          <Route path={PATHS.forgotPassword} element={<ForgotPasswordPage />} />
          <Route path={PATHS.resetPassword} element={<ResetPasswordPage />} />
        </Route>

        {/* Privadas: requieren sesión y comparten el layout con sidebar */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route element={<RequirePermission permission={PERMISSIONS.dashboardVer} />}>
              <Route path={PATHS.dashboard} element={<DashboardPage />} />
            </Route>

            <Route
              element={
                <RequirePermission
                  permission={[PERMISSIONS.ventasCrearPedido, PERMISSIONS.ventasCobrar]}
                />
              }
            >
              <Route path={`${PATHS.ventas}/*`} element={<VentasPage />} />
            </Route>

            <Route
              element={
                <RequirePermission
                  permission={[
                    PERMISSIONS.cajaAbrir,
                    PERMISSIONS.cajaVerSucursal,
                    PERMISSIONS.cajaVerTodas,
                  ]}
                />
              }
            >
              <Route path={`${PATHS.caja}/*`} element={<CajaPage />} />
            </Route>

            <Route
              element={
                <RequirePermission
                  permission={[PERMISSIONS.inventarioVer, PERMISSIONS.productosGestionar]}
                />
              }
            >
              <Route path={`${PATHS.productos}/*`} element={<ProductosPage />} />
            </Route>

            <Route element={<RequirePermission permission={PERMISSIONS.comprasGestionar} />}>
              <Route path={`${PATHS.compras}/*`} element={<ComprasPage />} />
              <Route path={`${PATHS.proveedores}/*`} element={<ProveedoresPage />} />
            </Route>

            <Route element={<RequirePermission permission={PERMISSIONS.produccionGestionar} />}>
              <Route path={`${PATHS.produccion}/*`} element={<ProduccionPage />} />
            </Route>

            <Route element={<RequirePermission permission={[PERMISSIONS.gastosGestionar, PERMISSIONS.gastosRegistrar]} />}>
              <Route path={`${PATHS.gastos}/*`} element={<GastosPage />} />
            </Route>

            <Route
              element={
                <RequirePermission
                  permission={[PERMISSIONS.reportesVerSucursal, PERMISSIONS.reportesVerTodas]}
                />
              }
            >
              <Route path={`${PATHS.reportes}/*`} element={<ReportesPage />} />
            </Route>

            <Route path={PATHS.configuracion}>
              <Route index element={<Navigate to={PATHS.configuracionGeneral} replace />} />
              <Route
                element={<RequirePermission permission={PERMISSIONS.configuracionGestionar} />}
              >
                <Route path="general" element={<ConfiguracionGeneralPage />} />
                <Route path="seguridad" element={<SeguridadPage />} />
              </Route>
              <Route element={<RequirePermission permission={PERMISSIONS.usuariosGestionar} />}>
                <Route path="personal" element={<PersonalPage />} />
              </Route>
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
