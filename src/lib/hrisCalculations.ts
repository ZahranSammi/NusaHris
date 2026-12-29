import type {
  AttendanceRecord,
  ComputedPayroll,
  Employee,
  HrisState,
} from '@/types/hris'

export function formatIDR(amount: number): string {
  const rounded = Math.round(Number(amount) || 0)
  return 'Rp ' + rounded.toLocaleString('id-ID')
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'SD'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function getAttendanceRecord(state: HrisState, empId: string): AttendanceRecord {
  return (
    state.attendance.find((a) => a.empId === empId) ?? {
      empId,
      present: state.company.workDays,
      late: 0,
      leave: 0,
      sick: 0,
      alpha: 0,
      overtimeHours: 0,
      todayIn: '08:00',
      todayOut: '-',
      method: 'Web Geo-Tagging',
    }
  )
}

export function computeDisciplineScore(att: AttendanceRecord): number {
  const raw = 100 - (Number(att.alpha) || 0) * 12 - (Number(att.late) || 0) * 3
  return Math.max(40, Math.min(100, raw))
}

export function computePayroll(state: HrisState, emp: Employee): ComputedPayroll {
  const att = getAttendanceRecord(state, emp.id)
  const workDays = state.company.workDays || 22
  const disciplineScore = computeDisciplineScore(att)
  const attendanceRatePct = Number(((att.present / workDays) * 100).toFixed(1))

  const baseSalary = Number(emp.baseSalary) || 0
  const fixedAllowance = Number(emp.fixedAllowance) || 0
  const mealTransport = (Number(att.present) || 0) * (Number(emp.dailyMealTransport) || 55000)

  // Tarif lembur per jam proporsional Kepmenaker (1/173 gaji pokok x 1,5)
  const overtimeHourlyRate = Math.round(((baseSalary / 173) * 1.5) / 500) * 500
  const overtimePay = (Number(att.overtimeHours) || 0) * overtimeHourlyRate

  const grossIncome = baseSalary + fixedAllowance + mealTransport + overtimePay

  const bpjsKes = Math.round(baseSalary * 0.01)
  const bpjsTk = Math.round(baseSalary * 0.03)
  const alphaDeduction = Math.round((baseSalary / workDays) * (Number(att.alpha) || 0))
  const lateDeduction = att.late > 2 ? (att.late - 2) * 50000 : 0
  const attendanceDeduction = alphaDeduction + lateDeduction
  const pph21 = grossIncome > 6500000 ? Math.round((grossIncome - 5400000) * 0.05) : 0

  const totalDeductions = bpjsKes + bpjsTk + attendanceDeduction + pph21
  const netPay = grossIncome - totalDeductions

  return {
    emp,
    att,
    disciplineScore,
    attendanceRatePct,
    baseSalary,
    fixedAllowance,
    mealTransport,
    overtimeHourlyRate,
    overtimePay,
    grossIncome,
    bpjsKes,
    bpjsTk,
    alphaDeduction,
    lateDeduction,
    attendanceDeduction,
    pph21,
    totalDeductions,
    netPay,
  }
}

export function computeTrendDelta(
  current: number,
  previous: number,
): { pctLabel: string; isPositive: boolean } {
  if (!previous) return { pctLabel: '+0.0%', isPositive: true }
  const delta = ((current - previous) / previous) * 100
  const sign = delta >= 0 ? '+' : ''
  return {
    pctLabel: `${sign}${delta.toFixed(1)}%`,
    isPositive: delta >= 0,
  }
}

export function exportPayrollCSV(rows: ComputedPayroll[], period: string): void {
  const headers = [
    'NIP',
    'Nama Karyawan',
    'Departemen',
    'Jabatan',
    'Hari Hadir',
    'Jam Lembur',
    'Skor Disiplin',
    'Gaji Pokok',
    'Tunjangan Tetap',
    'Makan & Transport',
    'Upah Lembur',
    'Potongan Total',
    'Take Home Pay',
    'Status Pembayaran',
  ]

  const csvLines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.emp.id,
        `"${r.emp.name.replace(/"/g, '""')}"`,
        `"${r.emp.department}"`,
        `"${r.emp.role}"`,
        r.att.present,
        r.att.overtimeHours,
        r.disciplineScore,
        r.baseSalary,
        r.fixedAllowance,
        r.mealTransport,
        r.overtimePay,
        r.totalDeductions,
        r.netPay,
        r.emp.payrollStatus,
      ].join(','),
    ),
  ]

  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `Rekap_Payroll_NusaHRIS_${period.replace(/\s+/g, '_')}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
