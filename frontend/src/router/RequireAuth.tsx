import { Navigate, useLocation } from 'react-router'
import type { ReactNode } from 'react'
import { useAuthStore } from '@/stores'

/**
 * Route guard: redirects to /login when the auth store has no token.
 * Preserves the originally-requested URL via location state so users land
 * back on the right page after a successful login.
 */
export default function RequireAuth({ children }: { children: ReactNode }) {
  const token = useAuthStore((s) => s.token)
  const location = useLocation()

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  return <>{children}</>
}
