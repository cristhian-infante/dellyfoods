import { Suspense } from "react"
import { Outlet } from "react-router-dom"

import { AppHeader } from "@/components/layout/app-header"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { PageLoader } from "@/components/shared/page-loader"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

/**
 * Layout de todas las pantallas privadas. Se monta una sola vez:
 * al navegar solo cambia el contenido del <Outlet />, el sidebar se mantiene.
 */
export function AppLayout() {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <AppHeader />
        <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 pt-0">
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
