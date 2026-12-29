export type DepartmentName =
  | 'Warehouse & Logistics'
  | 'Human Resources & GA'
  | 'Teknologi Informasi'
  | 'Finance & Accounting'
  | 'Sales & Operations'

export const DEPARTMENTS: readonly DepartmentName[] = [
  'Warehouse & Logistics',
  'Teknologi Informasi',
  'Human Resources & GA',
  'Finance & Accounting',
  'Sales & Operations',
] as const

export type EmploymentStatus = 'Tetap (PKWTT)' | 'Kontrak (PKWT)'
export type PayrollStatus = 'Draft' | 'Terverifikasi' | 'Dibayarkan'
export type LeaveRequestType = 'Lembur Operasional' | 'Cuti Tahunan'
export type LeaveRequestStatus = 'Menunggu' | 'Disetujui' | 'Ditolak'

export type ViewId = 'dashboard' | 'employees' | 'attendance' | 'payroll' | 'users'

export interface CompanyInfo {
  name: string
  address: string
  npwp: string
  period: string
  workDays: number
}

export interface DailyAttendanceLoad {
  logDate?: string
  day: string
  dateLabel: string
  activeStaff: number
  overtimeHours: number
  loadPct: number
  totalHours: number
}

export interface AvatarTint {
  bg: string
  text: string
}

export interface Employee {
  id: string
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
  payrollStatus: PayrollStatus
  avatarTint: AvatarTint
}

export interface AttendanceRecord {
  empId: string
  present: number
  late: number
  leave: number
  sick: number
  alpha: number
  overtimeHours: number
  todayIn: string
  todayOut: string
  method: string
}

export interface LeaveRequest {
  id: string
  empId: string
  type: LeaveRequestType
  dateRange: string
  amount: number
  reason: string
  status: LeaveRequestStatus
}

export interface HrisState {
  database: string
  company: CompanyInfo
  dailyAttendanceLoad: DailyAttendanceLoad[]
  employees: Employee[]
  attendance: AttendanceRecord[]
  leaveRequests: LeaveRequest[]
}

export interface ComputedPayroll {
  emp: Employee
  att: AttendanceRecord
  disciplineScore: number
  attendanceRatePct: number
  baseSalary: number
  fixedAllowance: number
  mealTransport: number
  overtimeHourlyRate: number
  overtimePay: number
  grossIncome: number
  bpjsKes: number
  bpjsTk: number
  alphaDeduction: number
  lateDeduction: number
  attendanceDeduction: number
  pph21: number
  totalDeductions: number
  netPay: number
}

export type ActiveModal =
  | { type: 'add-employee' }
  | { type: 'edit-employee'; empId: string }
  | { type: 'delete-employee'; empId: string }
  | { type: 'employee-360'; empId: string }
  | { type: 'edit-attendance'; empId: string }
  | { type: 'leave-request' }
  | { type: 'edit-leave-request'; reqId: string }
  | { type: 'delete-leave-request'; reqId: string }
  | { type: 'edit-compensation'; empId: string }
  | { type: 'payslip'; empId: string }
  | { type: 'company-settings' }
  | null
