import type {
  AuditLogEntry,
  AuthUser,
  ManagedUser,
  RoleCode,
} from '@/types/auth'
import type {
  AttendanceRecord,
  CompanyInfo,
  DepartmentName,
  Employee,
  EmploymentStatus,
  HrisState,
  LeaveRequest,
  LeaveRequestType,
  PayrollStatus,
} from '@/types/hris'

export interface EmployeeCreatePayload {
  id?: string
  name: string
  role: string
  department: DepartmentName
  status: EmploymentStatus
  joinDate?: string
  email?: string
  baseSalary: number
  fixedAllowance: number
  dailyMealTransport?: number
  leaveQuota?: number
}

export interface EmployeeUpdatePayload {
  name: string
  role: string
  department: DepartmentName
  status: EmploymentStatus
  joinDate: string
  email: string
  baseSalary: number
  fixedAllowance: number
  dailyMealTransport: number
  leaveQuota: number
  payrollStatus?: PayrollStatus
}

export interface AttendanceUpdatePayload {
  present: number
  late: number
  leave: number
  sick: number
  alpha: number
  overtimeHours: number
  todayIn?: string
  todayOut?: string
  method?: string
}

export interface LeaveRequestPayload {
  empId: string
  type: LeaveRequestType
  dateRange: string
  amount: number
  reason: string
}

export interface CompensationUpdatePayload {
  baseSalary: number
  fixedAllowance: number
  dailyMealTransport: number
  payrollStatus: PayrollStatus
}

export interface UserCreatePayload {
  email: string
  fullName: string
  password: string
  roleCode: RoleCode
  empId?: string | null
  isActive: boolean
}

export interface UserUpdatePayload {
  email: string
  fullName: string
  password?: string
  roleCode: RoleCode
  empId?: string | null
  isActive: boolean
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  })

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T
  if (!res.ok) {
    throw new ApiError(
      res.status,
      data?.error || `HTTP ${res.status}: Gagal memproses permintaan.`,
    )
  }
  return data
}

export const hrisApi = {
  health: () =>
    requestJson<{ ok: boolean; database: string; hasUsers: boolean }>(
      '/api/health',
    ),

  me: () => requestJson<{ user: AuthUser }>('/api/auth/me'),

  login: (email: string, password: string) =>
    requestJson<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () =>
    requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  bootstrap: () => requestJson<HrisState>('/api/bootstrap'),

  updateCompany: (payload: CompanyInfo) =>
    requestJson<CompanyInfo>('/api/company', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  createEmployee: (payload: EmployeeCreatePayload) =>
    requestJson<{ employee: Employee; attendance: AttendanceRecord }>(
      '/api/employees',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  updateEmployee: (id: string, payload: EmployeeUpdatePayload) =>
    requestJson<Employee>(`/api/employees/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteEmployee: (id: string) =>
    requestJson<{ deleted: boolean; id: string; name: string }>(
      `/api/employees/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),

  updateAttendance: (empId: string, payload: AttendanceUpdatePayload) =>
    requestJson<AttendanceRecord>(
      `/api/attendance/${encodeURIComponent(empId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
    ),

  clockAttendance: (empId: string) =>
    requestJson<{
      mode: 'in' | 'out' | 'update'
      time: string
      attendance: AttendanceRecord
    }>(`/api/attendance/${encodeURIComponent(empId)}/clock`, {
      method: 'POST',
    }),

  resetAttendance: (empId: string) =>
    requestJson<AttendanceRecord>(
      `/api/attendance/${encodeURIComponent(empId)}/reset`,
      { method: 'POST' },
    ),

  createLeaveRequest: (payload: LeaveRequestPayload) =>
    requestJson<LeaveRequest>('/api/leave-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateLeaveRequest: (id: string, payload: LeaveRequestPayload) =>
    requestJson<LeaveRequest>(`/api/leave-requests/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  decideLeaveRequest: (id: string, approved: boolean) =>
    requestJson<LeaveRequest>(
      `/api/leave-requests/${encodeURIComponent(id)}/decision`,
      { method: 'PATCH', body: JSON.stringify({ approved }) },
    ),

  deleteLeaveRequest: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(
      `/api/leave-requests/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),

  updatePayrollStatus: (empId: string, payrollStatus: PayrollStatus) =>
    requestJson<Employee>(`/api/payroll/${encodeURIComponent(empId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ payrollStatus }),
    }),

  updateCompensation: (empId: string, payload: CompensationUpdatePayload) =>
    requestJson<Employee>(
      `/api/payroll/${encodeURIComponent(empId)}/compensation`,
      { method: 'PUT', body: JSON.stringify(payload) },
    ),

  processAllPayroll: (department: DepartmentName | 'ALL') =>
    requestJson<{ updatedCount: number }>('/api/payroll/process-all', {
      method: 'POST',
      body: JSON.stringify({ department }),
    }),

  listUsers: () => requestJson<ManagedUser[]>('/api/users'),

  createUser: (payload: UserCreatePayload) =>
    requestJson<ManagedUser>('/api/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateUser: (id: string, payload: UserUpdatePayload) =>
    requestJson<ManagedUser>(`/api/users/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteUser: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(
      `/api/users/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),

  listAuditLogs: () => requestJson<AuditLogEntry[]>('/api/audit-logs'),
}
