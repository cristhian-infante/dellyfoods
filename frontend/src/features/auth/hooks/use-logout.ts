import { useState } from "react"
import { useNavigate } from "react-router-dom"

import { useAuth } from "@/features/auth/hooks/use-auth"
import { PATHS } from "@/routes/paths"

export function useLogout() {
  const navigate = useNavigate()
  const { logout } = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)

  const handleLogout = async () => {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      await logout()
      navigate(PATHS.login, { replace: true })
    } finally {
      setLoggingOut(false)
    }
  }

  return { handleLogout, loggingOut }
}
