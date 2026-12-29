import type { ReactNode } from 'react'
import { useAuth } from '@/context/AuthContext'
import type { PermissionCode } from '@/types/auth'

export function Can({
  permission,
  fallback = null,
  children,
}: {
  permission: PermissionCode
  fallback?: ReactNode
  children: ReactNode
}) {
  const { can } = useAuth()
  return can(permission) ? <>{children}</> : <>{fallback}</>
}
