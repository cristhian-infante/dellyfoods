import { useSearchParams } from "react-router-dom"

import { PageHeader } from "@/components/shared/page-header"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PermisosRoles } from "@/features/seguridad/components/permisos-roles"
import { SesionesActivas } from "@/features/seguridad/components/sesiones-activas"

export default function SeguridadPage() {
  const [params, setParams] = useSearchParams()
  const pestana = params.get("pestana") === "sesiones" ? "sesiones" : "roles"

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Seguridad"
        description="Qué puede hacer cada rol y quién tiene una sesión abierta."
      />
      <Tabs
        value={pestana}
        onValueChange={(v) => setParams(v === "sesiones" ? { pestana: "sesiones" } : {}, { replace: true })}
        className="gap-4"
      >
        <TabsList>
          <TabsTrigger value="roles">Roles y permisos</TabsTrigger>
          <TabsTrigger value="sesiones">Sesiones activas</TabsTrigger>
        </TabsList>
        <TabsContent value="roles">
          <PermisosRoles />
        </TabsContent>
        <TabsContent value="sesiones">
          <SesionesActivas />
        </TabsContent>
      </Tabs>
    </div>
  )
}
