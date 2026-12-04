import { useMemo, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { ChevronRightIcon } from "lucide-react"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"
import { isPathActive, type NavItem } from "@/config/navigation"
import { usePermissions } from "@/features/auth/hooks/use-permissions"

interface NavMainProps {
  label?: string
  items: NavItem[]
}

/** Menú principal. Solo muestra los módulos a los que el usuario tiene acceso. */
export function NavMain({ label, items }: NavMainProps) {
  const { pathname } = useLocation()
  const { canAccess } = usePermissions()

  const visibleItems = useMemo(
    () =>
      items
        .map((item) => ({
          ...item,
          items: item.items?.filter((subItem) => canAccess(subItem.permission)),
        }))
        .filter((item) =>
          item.items ? item.items.length > 0 : canAccess(item.permission)
        ),
    [items, canAccess]
  )

  return (
    <SidebarGroup>
      {label ? <SidebarGroupLabel>{label}</SidebarGroupLabel> : null}
      <SidebarMenu>
        {visibleItems.map((item) =>
          item.items?.length ? (
            <NavGroup key={item.title} item={item} pathname={pathname} />
          ) : (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                tooltip={item.title}
                isActive={isPathActive(pathname, item.url)}
                render={<Link to={item.url} />}
              >
                {item.icon}
                <span>{item.title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )
        )}
      </SidebarMenu>
    </SidebarGroup>
  )
}

/** Ítem con submenú: el padre solo abre/cierra, los hijos navegan. */
function NavGroup({ item, pathname }: { item: NavItem; pathname: string }) {
  const hasActiveChild = Boolean(
    item.items?.some((subItem) => isPathActive(pathname, subItem.url))
  )

  // Controlado: se abre solo al entrar a una de sus rutas; después respeta lo que haga el usuario.
  const [open, setOpen] = useState(hasActiveChild)
  const [wasActive, setWasActive] = useState(hasActiveChild)
  if (wasActive !== hasActiveChild) {
    setWasActive(hasActiveChild)
    if (hasActiveChild) setOpen(true)
  }

  return (
    <Collapsible open={open} onOpenChange={setOpen} render={<SidebarMenuItem />}>
      <CollapsibleTrigger
        render={
          <SidebarMenuButton
            tooltip={item.title}
            isActive={hasActiveChild}
            className="group/trigger"
          />
        }
      >
        {item.icon}
        <span>{item.title}</span>
        <ChevronRightIcon className="ml-auto transition-transform group-aria-expanded/trigger:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <SidebarMenuSub>
          {item.items?.map((subItem) => (
            <SidebarMenuSubItem key={subItem.title}>
              <SidebarMenuSubButton
                isActive={isPathActive(pathname, subItem.url)}
                render={<Link to={subItem.url} />}
              >
                <span>{subItem.title}</span>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      </CollapsibleContent>
    </Collapsible>
  )
}
