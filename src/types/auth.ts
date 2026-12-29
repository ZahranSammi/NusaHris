export type RoleCode = 'HR_ADMIN' | 'FINANCE' | 'EMPLOYEE'
export type DataScope = 'ALL' | 'SELF'

export const ROLE_CODES: readonly RoleCode[] = [
  'HR_ADMIN',
  'FINANCE',
  'EMPLOYEE',
] as const

export const ROLE_LABELS: Record<RoleCode, string> = {
  HR_ADMIN: 'HR Admin',
  FINANCE: 'Finance & Payroll',
  EMPLOYEE: 'Karyawan (ESS)',
}

export type PermissionCode =
  | 'dashboard:view'
  | 'company:read'
  | 'company:update'
  | 'employees:read'
  | 'employees:create'
  | 'employees:update'
  | 'employees:delete'
  | 'attendance:read'
  | 'attendance:clock'
  | 'attendance:update'
  | 'attendance:reset'
  | 'leave:read'
  | 'leave:create'
  | 'leave:update'
  | 'leave:decide'
  | 'leave:delete'
  | 'payroll:read'
  | 'payroll:update_comp'
  | 'payroll:update_status'
  | 'payroll:process_all'
  | 'payroll:export_csv'
  | 'payroll:print_slip'
  | 'users:manage'
  | 'audit:read'

export interface AuthUser {
  id: string
  email: string
  fullName: string
  roleCode: RoleCode
  roleLabel: string
  dataScope: DataScope
  empId: string | null
  isActive: boolean
  permissions: PermissionCode[]
}

export interface ManagedUser {
  id: string
  email: string
  fullName: string
  roleCode: RoleCode
  roleLabel: string
  dataScope: DataScope
  empId: string | null
  employeeName: string | null
  isActive: boolean
  createdAt: string
}

export interface AuditLogEntry {
  id: number
  actorUserId: string | null
  actorEmail: string | null
  actorRole: RoleCode | null
  action: string
  resource: string
  targetId: string | null
  metadata: Record<string, unknown>
  createdAt: string
}
