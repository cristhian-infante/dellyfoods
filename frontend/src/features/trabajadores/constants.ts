import { ROLES, type Role } from "@/features/auth/permissions"
import { toOptions } from "@/features/productos/constants"

export const ROL_LABEL: Record<Role, string> = {
  gerente_general: "Gerente general",
  supervisor: "Supervisor",
  cajero: "Cajero",
  vendedor: "Vendedor",
  produccion: "Producción",
}

/** Qué puede hacer cada rol (ayuda al elegirlo en el formulario). */
export const ROL_DESCRIPCION: Record<Role, string> = {
  gerente_general: "Ve y administra todas las sucursales, incluidos los trabajadores.",
  supervisor: "Administra su sucursal: caja, compras, producción, gastos y anulaciones.",
  cajero: "Abre y cierra caja, cobra pedidos y registra gastos.",
  vendedor: "Arma pedidos en el punto de venta.",
  produccion: "Registra recetas y órdenes de producción.",
}

export const ROL_OPTIONS = toOptions(ROL_LABEL)

/** El gerente general no tiene sucursal: trabaja en todas. */
export const esGerente = (rol: string | null | undefined) => rol === ROLES.gerenteGeneral
