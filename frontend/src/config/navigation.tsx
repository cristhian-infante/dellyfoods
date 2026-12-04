import type { ReactNode } from "react"
import {
  BarChart3,
  Boxes,
  ChefHat,
  Home,
  PackagePlus,
  Receipt,
  Settings,
  ShoppingCart,
  Truck,
  Wallet,
} from "lucide-react"

import { PERMISSIONS, type PermissionRequirement } from "@/features/auth/permissions"
import { PATHS } from "@/routes/paths"

export interface NavSubItem {
  title: string
  url: string
  /** Permiso requerido para ver el enlace (cualquiera de la lista). */
  permission?: PermissionRequirement
}

export interface NavItem extends NavSubItem {
  icon: ReactNode
  items?: NavSubItem[]
}

/**
 * Menú lateral. También se usa para armar el breadcrumb del encabezado.
 * Los permisos deben coincidir con los de `routes/app-routes.tsx`.
 */
export const NAV_MAIN: NavItem[] = [
  {
    title: "Dashboard",
    url: PATHS.dashboard,
    icon: <Home />,
    permission: PERMISSIONS.dashboardVer,
  },
  {
    title: "Ventas",
    url: PATHS.ventas,
    icon: <ShoppingCart />,
    permission: [PERMISSIONS.ventasCrearPedido, PERMISSIONS.ventasCobrar],
  },
  {
    title: "Caja",
    url: PATHS.caja,
    icon: <Wallet />,
    permission: [PERMISSIONS.cajaAbrir, PERMISSIONS.cajaVerSucursal, PERMISSIONS.cajaVerTodas],
  },
  {
    title: "Productos",
    url: PATHS.productos,
    icon: <Boxes />,
    permission: [PERMISSIONS.inventarioVer, PERMISSIONS.productosGestionar],
  },
  {
    title: "Compras",
    url: PATHS.compras,
    icon: <PackagePlus />,
    permission: PERMISSIONS.comprasGestionar,
  },
  {
    title: "Producción",
    url: PATHS.produccion,
    icon: <ChefHat />,
    permission: PERMISSIONS.produccionGestionar,
  },
  {
    title: "Gastos",
    url: PATHS.gastos,
    icon: <Receipt />,
    permission: [PERMISSIONS.gastosGestionar, PERMISSIONS.gastosRegistrar],
  },
  {
    title: "Reportes",
    url: PATHS.reportes,
    icon: <BarChart3 />,
    permission: [PERMISSIONS.reportesVerSucursal, PERMISSIONS.reportesVerTodas],
  },
  {
    title: "Proveedores",
    url: PATHS.proveedores,
    icon: <Truck />,
    permission: PERMISSIONS.comprasGestionar,
  },
  {
    title: "Configuración",
    url: PATHS.configuracion,
    icon: <Settings />,
    items: [
      {
        title: "General",
        url: PATHS.configuracionGeneral,
        permission: PERMISSIONS.configuracionGestionar,
      },
      {
        title: "Trabajadores",
        url: PATHS.configuracionPersonal,
        permission: PERMISSIONS.usuariosGestionar,
      },
      {
        title: "Seguridad",
        url: PATHS.configuracionSeguridad,
        permission: PERMISSIONS.configuracionGestionar,
      },
    ],
  },
]

export function isPathActive(pathname: string, url: string) {
  return pathname === url || pathname.startsWith(`${url}/`)
}

/** Breadcrumb para la ruta actual, ej. [Configuración, Trabajadores]. */
export function getBreadcrumb(pathname: string): { title: string; url?: string }[] {
  for (const item of NAV_MAIN) {
    const sub = item.items?.find((subItem) => isPathActive(pathname, subItem.url))
    if (sub) return [{ title: item.title }, { title: sub.title, url: sub.url }]
    if (isPathActive(pathname, item.url)) return [{ title: item.title, url: item.url }]
  }
  return []
}
