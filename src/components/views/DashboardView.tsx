import { useMemo, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Landmark,
  Maximize2,
  Package,
  Plus,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useAuth } from '@/context/AuthContext'
import { computePayroll, formatIDR, getInitials } from '@/lib/hrisCalculations'
import { DEPARTMENTS } from '@/types/hris'
import type { DepartmentName, HrisState, ViewId } from '@/types/hris'

export interface DashboardViewProps {
  state: HrisState
  isDbConnected: boolean
  deptFilter: DepartmentName | 'ALL'
  onNavigate: (v: ViewId) => void
  onOpenAddEmployee: () => void
  onDecideLeave: (reqId: string, approved: boolean) => void
  onOpenPayslip: (empId: string) => void
}

const ACCENT_BAR_COLORS = [
  'bg-[#7C6FF6]',
  'bg-[#4F46E5]',
  'bg-[#0EA5E9]',
  'bg-[#10B981]',
  'bg-[#F59E0B]',
  'bg-[#F43F5E]',
] as const

const TOTAL_TICKS = 44

function renderDeptIcon(name: DepartmentName) {
  switch (name) {
    case 'Warehouse & Logistics':
      return <Package className="size-4" />
    case 'Teknologi Informasi':
      return <Cpu className="size-4" />
    case 'Human Resources & GA':
      return <Users className="size-4" />
    case 'Finance & Accounting':
      return <Landmark className="size-4" />
    case 'Sales & Operations':
    default:
      return <TrendingUp className="size-4" />
  }
}

export function DashboardView({
  state,
  isDbConnected,
  deptFilter,
  onNavigate,
  onOpenAddEmployee,
  onDecideLeave,
  onOpenPayslip,
}: DashboardViewProps) {
  const { user, can } = useAuth()
  const canCreateEmp = can('employees:create')
  const canDecideLeave = can('leave:decide')
  const canVerifyPayroll = can('payroll:update_status')
  const isSelfOnly = user?.dataScope === 'SELF'
  const [activeDayIdx, setActiveDayIdx] = useState(0)
  const [disciplineState, setDisciplineState] = useState<{
    filter: DepartmentName | 'ALL'
    page: number
  }>({ filter: deptFilter, page: 0 })
  const [deptPerfState, setDeptPerfState] = useState<{
    filter: DepartmentName | 'ALL'
    idx: number
  }>({ filter: deptFilter, idx: 0 })

  const disciplinePage =
    disciplineState.filter === deptFilter ? disciplineState.page : 0

  const defaultDeptIdx = useMemo(() => {
    if (deptFilter === 'ALL') return 0
    const idx = DEPARTMENTS.indexOf(deptFilter)
    return idx >= 0 ? idx : 0
  }, [deptFilter])

  const deptPerfIdx =
    deptPerfState.filter === deptFilter ? deptPerfState.idx : defaultDeptIdx

  const workDays = state.company.workDays || 22

  const filteredEmployees = useMemo(
    () =>
      state.employees.filter(
        (emp) => deptFilter === 'ALL' || emp.department === deptFilter,
      ),
    [state.employees, deptFilter],
  )

  const payrollRows = useMemo(
    () => filteredEmployees.map((emp) => computePayroll(state, emp)),
    [state, filteredEmployees],
  )

  const allCompanyPayroll = useMemo(
    () => state.employees.map((emp) => computePayroll(state, emp)),
    [state],
  )

  const kpiSummary = useMemo(() => {
    const totalNet = payrollRows.reduce((s, r) => s + r.netPay, 0)
    const totalGross = payrollRows.reduce((s, r) => s + r.grossIncome, 0)
    const totalOvertimePay = payrollRows.reduce((s, r) => s + r.overtimePay, 0)
    const totalOvertimeHours = payrollRows.reduce(
      (s, r) => s + r.att.overtimeHours,
      0,
    )
    const tetapCount = filteredEmployees.filter((e) =>
      e.status.includes('Tetap'),
    ).length
    const kontrakCount = filteredEmployees.length - tetapCount
    const paidCount = filteredEmployees.filter(
      (e) => e.payrollStatus === 'Dibayarkan',
    ).length

    const totalPossibleDays = filteredEmployees.length * workDays || 1
    const totalPresentDays = payrollRows.reduce((s, r) => s + r.att.present, 0)
    const attendanceRate = filteredEmployees.length
      ? (totalPresentDays / totalPossibleDays) * 100
      : 0

    return {
      totalNet,
      totalGross,
      totalOvertimePay,
      totalOvertimeHours,
      tetapCount,
      kontrakCount,
      paidCount,
      attendanceRate,
    }
  }, [payrollRows, filteredEmployees, workDays])

  const dailyLoad = state.dailyAttendanceLoad
  const safeActiveDayIdx = Math.min(
    Math.max(0, activeDayIdx),
    Math.max(0, dailyLoad.length - 1),
  )
  const activeDay = dailyLoad[safeActiveDayIdx]
  const tooltipLeftPct = Math.max(
    18,
    Math.min(
      82,
      ((safeActiveDayIdx + 0.5) / Math.max(dailyLoad.length, 1)) * 100,
    ),
  )

  const rankedRows = useMemo(
    () =>
      [...payrollRows].sort((a, b) => {
        if (b.disciplineScore !== a.disciplineScore) {
          return b.disciplineScore - a.disciplineScore
        }
        if (b.att.present !== a.att.present) return b.att.present - a.att.present
        return b.att.overtimeHours - a.att.overtimeHours
      }),
    [payrollRows],
  )
  const maxDiscPage = Math.max(0, Math.ceil(rankedRows.length / 3) - 1)
  const safeDiscPage = Math.min(disciplinePage, maxDiscPage)
  const visibleDisciplineRows = rankedRows.slice(
    safeDiscPage * 3,
    safeDiscPage * 3 + 3,
  )
  const overtimePctOfPayroll =
    kpiSummary.totalNet > 0
      ? ((kpiSummary.totalOvertimePay / kpiSummary.totalNet) * 100).toFixed(1)
      : '0.0'

  const distItems = useMemo(() => {
    const companyNetSum =
      allCompanyPayroll.reduce((s, r) => s + r.netPay, 0) || 1
    const companyOvertimeSum = allCompanyPayroll.reduce(
      (s, r) => s + r.overtimePay,
      0,
    )

    const deptList: {
      name: string
      sub: string
      amount: number
      colorClass: string
      dimmed: boolean
    }[] = DEPARTMENTS.map((dept, idx) => {
      const rows = allCompanyPayroll.filter((r) => r.emp.department === dept)
      const deptNet = rows.reduce((s, r) => s + r.netPay, 0)
      const share =
        allCompanyPayroll.length === 0
          ? '0.0'
          : ((deptNet / companyNetSum) * 100).toFixed(1)
      return {
        name: dept,
        sub: `${share}% • ${rows.length} org`,
        amount: deptNet,
        colorClass: ACCENT_BAR_COLORS[idx % ACCENT_BAR_COLORS.length],
        dimmed: deptFilter !== 'ALL' && deptFilter !== dept,
      }
    })

    deptList.push({
      name: 'Total Upah Lembur',
      sub: `${
        allCompanyPayroll.length === 0
          ? '0.0'
          : ((companyOvertimeSum / companyNetSum) * 100).toFixed(1)
      }% • Komponen Absensi`,
      amount:
        deptFilter === 'ALL' ? companyOvertimeSum : kpiSummary.totalOvertimePay,
      colorClass: ACCENT_BAR_COLORS[5],
      dimmed: false,
    })

    return deptList
  }, [allCompanyPayroll, deptFilter, kpiSummary.totalOvertimePay])

  const deptAttData = useMemo(() => {
    const safeIdx =
      ((deptPerfIdx % DEPARTMENTS.length) + DEPARTMENTS.length) %
      DEPARTMENTS.length
    const name = DEPARTMENTS[safeIdx]
    const deptRows = allCompanyPayroll.filter((r) => r.emp.department === name)
    const deptPayrollTotal = deptRows.reduce((s, r) => s + r.netPay, 0)
    const deptOvertimeHours = deptRows.reduce(
      (s, r) => s + r.att.overtimeHours,
      0,
    )
    const avgDiscipline = deptRows.length
      ? deptRows.reduce((s, r) => s + r.disciplineScore, 0) / deptRows.length
      : 0
    const attRate = deptRows.length
      ? (deptRows.reduce((s, r) => s + r.att.present, 0) /
          (deptRows.length * workDays)) *
        100
      : 0
    const scorePct = Math.max(0, Math.min(100, Math.round(attRate)))
    const filledTicks = Math.round((scorePct / 100) * TOTAL_TICKS)

    return {
      safeIdx,
      totalDepts: DEPARTMENTS.length,
      name,
      empCount: deptRows.length,
      deptPayrollTotal,
      deptOvertimeHours,
      avgDiscipline,
      attRate,
      scorePct,
      filledTicks,
    }
  }, [deptPerfIdx, allCompanyPayroll, workDays])

  const employeeById = useMemo(
    () => new Map(state.employees.map((e) => [e.id, e])),
    [state.employees],
  )

  const priorityActions = useMemo(() => {
    const allPending = state.leaveRequests.filter((r) => {
      if (r.status !== 'Menunggu') return false
      const emp = employeeById.get(r.empId)
      return Boolean(emp && (deptFilter === 'ALL' || emp.department === deptFilter))
    })
    const allDrafts = payrollRows.filter((r) => r.emp.payrollStatus === 'Draft')
    const pendingRequests = allPending.slice(0, 6)
    const draftPayrolls = allDrafts.slice(0, 5)

    return {
      pendingRequests,
      pendingTotal: allPending.length,
      draftPayrolls,
      draftTotal: allDrafts.length,
      totalRows: pendingRequests.length + draftPayrolls.length,
    }
  }, [state.leaveRequests, employeeById, deptFilter, payrollRows])

  return (
    <div className="space-y-5">
      {/* Empty Database Welcome Banner (shown when 0 employees exist) */}
      {isDbConnected && state.employees.length === 0 && !isSelfOnly && (
        <Card className="rounded-[18px] border border-dashed border-[#C4BFFA] bg-[#F3F2FF]/70 py-5 shadow-none ring-0 dark:border-indigo-500/40 dark:bg-indigo-500/10">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 px-6">
            <div className="space-y-1">
              <div className="text-[15.5px] font-bold text-foreground">
                Database PostgreSQL aktif &amp; masih kosong (tanpa data dummy)
              </div>
              <p className="text-[13px] text-muted-foreground">
                Mulai tambahkan karyawan pertama Anda untuk menggunakan Modul 1
                (Absensi &amp; Cuti) dan Modul 2 (Penggajian) secara penuh.
              </p>
            </div>
            {canCreateEmp && (
              <Button
                type="button"
                onClick={onOpenAddEmployee}
                className="h-9 gap-1.5 rounded-[10px] bg-[#5B4CE6] px-4 text-[13px] font-semibold text-white hover:bg-[#4A3BD6]"
              >
                <Plus className="size-4" />
                <span>Tambah Karyawan Pertama</span>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {isDbConnected && isSelfOnly && !user?.empId && (
        <Card className="rounded-[18px] border border-dashed border-amber-300 bg-amber-50/70 py-5 shadow-none ring-0 dark:border-amber-500/40 dark:bg-amber-500/10">
          <CardContent className="px-6">
            <div className="text-[15px] font-bold text-amber-900 dark:text-amber-200">
              Akun Karyawan belum ditautkan ke NIP
            </div>
            <p className="mt-1 text-[13px] text-amber-800/90 dark:text-amber-300">
              Hubungi <strong>HR Admin</strong> melalui menu <em>User &amp; Audit</em> untuk menautkan akun login Anda ke data karyawan agar presensi &amp; slip gaji pribadi muncul.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Row 1: 5-Column Typographic KPI Strip */}
      <section
        aria-label="Ringkasan Metrik Utama Absensi dan Penggajian"
        className="grid grid-cols-1 gap-y-5 border-b border-border/75 pb-6 sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-border/75"
      >
        <div className="flex min-w-0 flex-col gap-1.5 lg:pr-5">
          <span className="truncate text-[12.5px] font-medium text-muted-foreground">
            Total Take-Home Pay
          </span>
          <div className="tabular-nums whitespace-nowrap text-[clamp(18px,1.45vw,23px)] font-bold tracking-tight text-foreground">
            {formatIDR(kpiSummary.totalNet)}
          </div>
          <div className="tabular-nums text-[12px] text-muted-foreground">
            {kpiSummary.paidCount}/{filteredEmployees.length} slip dibayarkan
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 lg:px-5">
          <span className="truncate text-[12.5px] font-medium text-muted-foreground">
            Total Bruto / Biaya SDM
          </span>
          <div className="tabular-nums whitespace-nowrap text-[clamp(18px,1.45vw,23px)] font-bold tracking-tight text-foreground">
            {formatIDR(kpiSummary.totalGross)}
          </div>
          <div className="tabular-nums text-[12px] text-muted-foreground">
            Periode {state.company.period}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 lg:px-5">
          <span className="truncate text-[12.5px] font-medium text-muted-foreground">
            Karyawan Aktif
          </span>
          <div className="tabular-nums whitespace-nowrap text-[clamp(18px,1.45vw,23px)] font-bold tracking-tight text-foreground">
            {filteredEmployees.length.toLocaleString('id-ID')}{' '}
            <span className="text-[0.72em] font-semibold text-muted-foreground">
              Orang
            </span>
          </div>
          <div className="tabular-nums text-[12px] text-muted-foreground">
            {kpiSummary.tetapCount.toLocaleString('id-ID')} Tetap •{' '}
            {kpiSummary.kontrakCount.toLocaleString('id-ID')} Kontrak
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 lg:px-5">
          <span className="truncate text-[12.5px] font-medium text-muted-foreground">
            Total Jam Lembur
          </span>
          <div className="tabular-nums whitespace-nowrap text-[clamp(18px,1.45vw,23px)] font-bold tracking-tight text-foreground">
            {kpiSummary.totalOvertimeHours.toLocaleString('id-ID')}{' '}
            <span className="text-[0.72em] font-semibold text-muted-foreground">
              Jam
            </span>
          </div>
          <div className="tabular-nums text-[12px] text-muted-foreground">
            Upah {formatIDR(kpiSummary.totalOvertimePay)}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 lg:pl-5">
          <span className="truncate text-[12.5px] font-medium text-muted-foreground">
            Tingkat Kehadiran
          </span>
          <div className="tabular-nums whitespace-nowrap text-[clamp(18px,1.45vw,23px)] font-bold tracking-tight text-foreground">
            {kpiSummary.attendanceRate.toFixed(1)}%
          </div>
          <div className="tabular-nums text-[12px] text-muted-foreground">
            Standar {workDays} hari kerja/bulan
          </div>
        </div>
      </section>

      {/* Row 2: Daily Attendance Log Chart + Discipline Carousel */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="flex flex-col gap-4 rounded-[18px] border border-border/85 py-5 ring-0 shadow-none">
          <CardHeader className="flex flex-row items-start justify-between gap-3 px-5.5">
            <div className="min-w-0">
              <CardTitle className="text-[15.5px] font-bold tracking-tight text-foreground">
                Log Presensi &amp; Jam Kerja Harian
              </CardTitle>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Terisi otomatis dari aktivitas Clock-In/Out &amp; Edit Rekap Absensi
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => onNavigate('attendance')}
              title="Buka Modul Absensi & Cuti"
              aria-label="Buka Modul Absensi dan Cuti"
              className="size-8 shrink-0 rounded-lg border-border text-muted-foreground hover:text-foreground"
            >
              <Maximize2 className="size-3.5" />
            </Button>
          </CardHeader>

          <CardContent className="mt-auto px-5.5">
            {dailyLoad.length === 0 ? (
              <div className="bg-hatch-track flex h-[214px] flex-col items-center justify-center gap-2 rounded-[18px] border border-dashed border-border p-6 text-center">
                <Clock className="size-6 text-muted-foreground/70" />
                <p className="text-sm font-semibold text-foreground">
                  Belum ada log presensi harian
                </p>
                <p className="max-w-xs text-xs text-muted-foreground">
                  Tambahkan karyawan lalu lakukan Clock-In atau Edit Rekap di
                  Modul Absensi untuk melihat grafik beban kerja.
                </p>
              </div>
            ) : (
              <div className="flex items-stretch gap-3 pt-1">
                <div
                  aria-hidden="true"
                  className="tabular-nums flex h-[214px] min-w-[34px] shrink-0 flex-col justify-between pb-[26px] text-right text-[11px] font-medium text-muted-foreground/80 select-none"
                >
                  <span>100%</span>
                  <span>75%</span>
                  <span>50%</span>
                  <span>25%</span>
                  <span>0%</span>
                </div>

                <div className="relative min-w-0 flex-1">
                  {activeDay && (
                    <div
                      role="status"
                      aria-live="polite"
                      style={{ left: `${tooltipLeftPct}%` }}
                      className="pointer-events-none absolute top-1 z-20 min-w-[168px] -translate-x-1/2 rounded-[14px] border border-white/10 bg-[#1B1D2C] px-3.5 py-2.5 text-[12px] text-white shadow-[0_14px_32px_rgba(15,23,42,0.28)] transition-[left,opacity] duration-200"
                    >
                      <div className="mb-1.5 whitespace-nowrap border-b border-white/12 pb-1.5 text-[12px] font-bold text-white">
                        {activeDay.dateLabel}
                      </div>
                      <div className="space-y-0.5 text-[11.5px]">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-slate-300">Hadir</span>
                          <span className="tabular-nums font-semibold text-white">
                            {activeDay.activeStaff} org
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-slate-300">Lembur</span>
                          <span className="tabular-nums font-semibold text-white">
                            {activeDay.overtimeHours} jam
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-slate-300">Utilisasi</span>
                          <span className="tabular-nums font-semibold text-white">
                            {activeDay.loadPct}%
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div
                    className="grid h-[214px] items-end gap-2.5 sm:gap-3.5"
                    style={{
                      gridTemplateColumns: `repeat(${Math.max(dailyLoad.length, 1)}, minmax(0, 1fr))`,
                    }}
                  >
                    {dailyLoad.map((d, idx) => {
                      const isActive = idx === safeActiveDayIdx
                      return (
                        <button
                          key={d.logDate ?? `${d.day}-${idx}`}
                          type="button"
                          onMouseEnter={() => setActiveDayIdx(idx)}
                          onFocus={() => setActiveDayIdx(idx)}
                          onClick={() => setActiveDayIdx(idx)}
                          className="group flex h-full flex-col text-left outline-none"
                        >
                          <div className="bg-hatch-track relative flex w-full flex-1 items-end overflow-hidden rounded-[18px] border border-slate-900/[0.045] transition-colors group-focus-visible:ring-2 group-focus-visible:ring-ring dark:border-white/[0.06]">
                            <div
                              style={{ height: `${Math.max(8, d.loadPct)}%` }}
                              className={`min-h-[12px] w-full rounded-[16px] transition-all duration-200 ${
                                isActive
                                  ? 'bg-[#8C80F8] shadow-[0_6px_18px_rgba(109,94,245,0.28)]'
                                  : 'bg-[#E3E0FB] group-hover:bg-[#8C80F8] dark:bg-[#332E66]'
                              }`}
                            />
                          </div>
                          <span
                            className={`mt-2 w-full text-center text-[12px] ${
                              isActive
                                ? 'font-semibold text-foreground'
                                : 'font-medium text-muted-foreground'
                            }`}
                          >
                            {d.day}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Card: Kehadiran & Disiplin Terbaik */}
        <Card className="flex flex-col gap-4 rounded-[18px] border border-border/85 py-5 ring-0 shadow-none">
          <CardHeader className="flex flex-row items-start justify-between gap-3 px-5.5">
            <div className="min-w-0">
              <CardTitle className="text-[15.5px] font-bold tracking-tight text-foreground">
                Kehadiran &amp; Disiplin Terbaik
              </CardTitle>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Peringkat real-time dari data absensi PostgreSQL
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Halaman sebelumnya"
                disabled={safeDiscPage <= 0}
                onClick={() =>
                  setDisciplineState({
                    filter: deptFilter,
                    page: Math.max(0, safeDiscPage - 1),
                  })
                }
                className="size-8 rounded-lg border-border text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Halaman berikutnya"
                disabled={safeDiscPage >= maxDiscPage}
                onClick={() =>
                  setDisciplineState({
                    filter: deptFilter,
                    page: Math.min(maxDiscPage, safeDiscPage + 1),
                  })
                }
                className="size-8 rounded-lg border-border text-muted-foreground hover:text-foreground"
              >
                <ChevronRight className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onNavigate('attendance')}
                className="h-8 rounded-lg border-border px-2.5 text-[12px] font-semibold text-muted-foreground hover:text-foreground"
              >
                Lihat semua
              </Button>
            </div>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col justify-between gap-4 px-5.5">
            {visibleDisciplineRows.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-border bg-muted/25 p-8 text-center">
                <Users className="size-6 text-muted-foreground/70" />
                <p className="text-sm font-semibold text-foreground">
                  Belum ada data karyawan
                </p>
                <p className="text-xs text-muted-foreground">
                  Tambahkan karyawan melalui tombol Tambah Karyawan.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {visibleDisciplineRows.map((row) => (
                  <div
                    key={row.emp.id}
                    className="flex min-w-0 flex-col gap-3 rounded-[14px] border border-border/80 bg-muted/35 p-3.5 transition-all hover:-translate-y-0.5 hover:border-[#C4BFFA] hover:shadow-xs dark:hover:border-indigo-400/50"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        style={{
                          backgroundColor: row.emp.avatarTint.bg,
                          color: row.emp.avatarTint.text,
                        }}
                        aria-hidden="true"
                        className="flex size-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold"
                      >
                        {getInitials(row.emp.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-bold text-foreground">
                          {row.emp.name}
                        </div>
                        <div className="truncate text-[11.5px] text-muted-foreground">
                          {row.emp.role}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5 border-t border-border/65 pt-2.5 text-[12px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Kehadiran</span>
                        <span className="tabular-nums whitespace-nowrap font-semibold text-foreground">
                          {row.att.present}/{workDays} hr
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Upah Lembur</span>
                        <span className="tabular-nums whitespace-nowrap font-semibold text-foreground">
                          {formatIDR(row.overtimePay)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Disiplin</span>
                        <span className="tabular-nums inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="size-3.5" />
                          {row.disciplineScore}/100
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E5E3FC] bg-[#F3F2FF] px-4 py-3 dark:border-indigo-500/25 dark:bg-indigo-500/12">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-[#E5E3FC] bg-white text-[#5B4CE6] shadow-2xs dark:border-indigo-500/30 dark:bg-indigo-500/20 dark:text-indigo-300">
                  <Sparkles className="size-4" />
                </span>
                <span className="text-[12.5px] leading-snug text-foreground">
                  Total Upah Lembur{' '}
                  <strong className="tabular-nums whitespace-nowrap font-bold">
                    {formatIDR(kpiSummary.totalOvertimePay)}
                  </strong>{' '}
                  <span className="text-muted-foreground">
                    (+{overtimePctOfPayroll}% dari total payroll)
                  </span>
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onNavigate('payroll')}
                className="h-8 gap-1 rounded-lg px-2.5 text-[12.5px] font-semibold text-[#5B4CE6] hover:bg-[#5B4CE6]/10 hover:text-[#5B4CE6] dark:text-indigo-300 dark:hover:bg-indigo-500/20"
              >
                <span>Lihat rincian payroll</span>
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Row 3: 2-Col Payroll Distribution + Department Meter */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="flex flex-col gap-4 rounded-[18px] border border-border/85 py-5 ring-0 shadow-none">
          <CardHeader className="flex flex-row items-start justify-between gap-3 px-5.5">
            <div className="min-w-0">
              <CardTitle className="text-[15.5px] font-bold tracking-tight text-foreground">
                Distribusi Anggaran Payroll
              </CardTitle>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Alokasi Take-Home Pay real-time per departemen
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => onNavigate('payroll')}
              title="Buka Modul Penggajian"
              aria-label="Buka Modul Penggajian"
              className="size-8 shrink-0 rounded-lg border-border text-muted-foreground hover:text-foreground"
            >
              <Maximize2 className="size-3.5" />
            </Button>
          </CardHeader>

          <CardContent className="px-5.5">
            <div className="grid grid-cols-1 gap-x-7 gap-y-2 sm:grid-cols-2">
              {distItems.map((item) => (
                <div
                  key={item.name}
                  className={`flex min-w-0 items-center justify-between gap-3 border-b border-dashed border-border/75 py-2.5 transition-opacity ${
                    item.dimmed ? 'opacity-40' : 'opacity-100'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className={`h-[18px] w-[3px] shrink-0 rounded-full ${item.colorClass}`}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-foreground">
                        {item.name}
                      </div>
                      <div className="tabular-nums text-[11.5px] text-muted-foreground">
                        {item.sub}
                      </div>
                    </div>
                  </div>
                  <span className="tabular-nums whitespace-nowrap text-[13px] font-bold text-foreground">
                    {formatIDR(item.amount)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="flex flex-col gap-4 rounded-[18px] border border-border/85 py-5 ring-0 shadow-none">
          <CardHeader className="flex flex-row items-start justify-between gap-3 px-5.5">
            <div className="min-w-0">
              <CardTitle className="text-[15.5px] font-bold tracking-tight text-foreground">
                Kehadiran &amp; Payroll Departemen
              </CardTitle>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Tingkat kehadiran bulanan &amp; beban gaji per unit kerja
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Departemen sebelumnya"
                onClick={() =>
                  setDeptPerfState({
                    filter: deptFilter,
                    idx:
                      (deptPerfIdx - 1 + DEPARTMENTS.length) % DEPARTMENTS.length,
                  })
                }
                className="size-8 rounded-lg border-border text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Departemen berikutnya"
                onClick={() =>
                  setDeptPerfState({
                    filter: deptFilter,
                    idx: (deptPerfIdx + 1) % DEPARTMENTS.length,
                  })
                }
                className="size-8 rounded-lg border-border text-muted-foreground hover:text-foreground"
              >
                <ChevronRight className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onNavigate('employees')}
                className="h-8 rounded-lg border-border px-2.5 text-[12px] font-semibold text-muted-foreground hover:text-foreground"
              >
                Lihat semua
              </Button>
            </div>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col justify-between gap-4 px-5.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E0DDFC] bg-[#EFEFFD] text-[#5B4CE6] dark:border-indigo-500/30 dark:bg-indigo-500/20 dark:text-indigo-300">
                  {renderDeptIcon(deptAttData.name)}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[14.5px] font-bold text-foreground">
                    {deptAttData.name}
                  </div>
                  <div className="tabular-nums text-[12px] text-muted-foreground">
                    {deptAttData.empCount} Karyawan • Disiplin{' '}
                    {deptAttData.avgDiscipline.toFixed(0)}/100 • Unit{' '}
                    {deptAttData.safeIdx + 1}/{deptAttData.totalDepts}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="tabular-nums inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-muted/45 px-2.5 py-1 text-[12px] font-medium text-muted-foreground">
                  Payroll
                  <strong className="font-bold text-[#6D5EF5] dark:text-indigo-300">
                    {formatIDR(deptAttData.deptPayrollTotal)}
                  </strong>
                </span>
                <span className="tabular-nums inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-muted/45 px-2.5 py-1 text-[12px] font-medium text-muted-foreground">
                  Kehadiran
                  <strong className="font-bold text-emerald-600 dark:text-emerald-400">
                    {deptAttData.attRate.toFixed(1)}%
                  </strong>
                </span>
              </div>
            </div>

            <div>
              <div className="my-2 flex h-[34px] items-center justify-between gap-[3px]">
                {Array.from({ length: TOTAL_TICKS }, (_, idx) => {
                  const isFilled = idx < deptAttData.filledTicks
                  return (
                    <span
                      key={idx}
                      style={{
                        transitionDelay: isFilled ? `${idx * 7}ms` : '0ms',
                      }}
                      className={`h-[26px] max-w-[6px] flex-1 rounded-full transition-colors duration-200 ${
                        isFilled
                          ? 'bg-gradient-to-b from-emerald-400 to-emerald-600'
                          : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                  )
                })}
              </div>

              <div className="tabular-nums flex items-center justify-between text-[11.5px] font-medium text-muted-foreground">
                <span>0%</span>
                <span>50%</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {deptAttData.attRate.toFixed(1)}%
                </span>
                <span>100%</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/50 px-3.5 py-2.5 text-[12px] text-muted-foreground">
              <span>
                {deptAttData.empCount === 0
                  ? 'Belum ada karyawan pada departemen ini.'
                  : `Data langsung dari tabel employees & attendance_records (${state.database}).`}
              </span>
              <span className="tabular-nums whitespace-nowrap font-semibold text-foreground">
                Lembur {deptAttData.deptOvertimeHours} jam
              </span>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Row 4: Tindakan Prioritas HR */}
      <Card className="flex flex-col gap-4 rounded-[18px] border border-border/85 py-5 ring-0 shadow-none">
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 px-5.5">
          <div className="min-w-0">
            <CardTitle className="text-[15.5px] font-bold tracking-tight text-foreground">
              Tindakan Prioritas HR Hari Ini
            </CardTitle>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              Persetujuan izin/lembur (Modul 1) dan verifikasi slip gaji (Modul 2)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onNavigate('attendance')}
              className="h-8 rounded-lg border-border px-2.5 text-[12px] font-semibold"
            >
              1. Absensi &amp; Cuti ({priorityActions.pendingTotal.toLocaleString('id-ID')})
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onNavigate('payroll')}
              className="h-8 rounded-lg border-border px-2.5 text-[12px] font-semibold"
            >
              2. Penggajian ({priorityActions.draftTotal.toLocaleString('id-ID')} draft)
            </Button>
          </div>
        </CardHeader>

        <CardContent className="px-5.5">
          <div className="overflow-hidden rounded-xl border border-border/80">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="px-3.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Modul
                  </TableHead>
                  <TableHead className="px-3.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Karyawan
                  </TableHead>
                  <TableHead className="px-3.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Keterangan Tindak Lanjut
                  </TableHead>
                  <TableHead className="px-3.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Status
                  </TableHead>
                  <TableHead className="px-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Aksi Cepat
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {priorityActions.totalRows === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      Tidak ada tindakan prioritas menunggu saat ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {priorityActions.pendingRequests.map((r) => {
                      const emp = employeeById.get(r.empId)
                      return (
                        <TableRow key={`req-${r.id}`}>
                          <TableCell className="px-3.5">
                            <Badge
                              variant="outline"
                              className="border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                            >
                              1. Absensi &amp; Cuti
                            </Badge>
                          </TableCell>
                          <TableCell className="px-3.5">
                            <div className="font-semibold text-foreground">
                              {emp ? emp.name : r.empId}
                            </div>
                            <div className="text-[11.5px] text-muted-foreground">
                              {r.type} • {r.dateRange}
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-normal px-3.5 text-[13px] text-muted-foreground">
                            {r.reason}
                          </TableCell>
                          <TableCell className="px-3.5">
                            <Badge
                              variant="outline"
                              className="border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                            >
                              Menunggu Approval
                            </Badge>
                          </TableCell>
                          <TableCell className="px-3.5 text-right">
                            {canDecideLeave &&
                            !(user?.empId && r.empId === user.empId) ? (
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => onDecideLeave(r.id, true)}
                                  className="h-8 rounded-lg border-emerald-200 bg-emerald-50 px-2.5 text-[12px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                                >
                                  Setujui
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => onDecideLeave(r.id, false)}
                                  className="h-8 rounded-lg border-rose-200 bg-rose-50 px-2.5 text-[12px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                                >
                                  Tolak
                                </Button>
                              </div>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => onNavigate('attendance')}
                                className="h-8 rounded-lg px-3 text-[12px] font-semibold"
                              >
                                Lihat
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}

                    {priorityActions.draftPayrolls.map((row) => (
                      <TableRow key={`pay-${row.emp.id}`}>
                        <TableCell className="px-3.5">
                          <Badge
                            variant="outline"
                            className="border-[#DDD9FC] bg-[#F3F2FF] text-[#5B4CE6] dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                          >
                            2. Penggajian
                          </Badge>
                        </TableCell>
                        <TableCell className="px-3.5">
                          <div className="font-semibold text-foreground">
                            {row.emp.name}
                          </div>
                          <div className="text-[11.5px] text-muted-foreground">
                            {row.emp.department}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-normal px-3.5 text-[13px] text-muted-foreground">
                          Take-Home Pay terhitung{' '}
                          <strong className="tabular-nums whitespace-nowrap font-semibold text-foreground">
                            {formatIDR(row.netPay)}
                          </strong>{' '}
                          membutuhkan verifikasi slip.
                        </TableCell>
                        <TableCell className="px-3.5">
                          <Badge
                            variant="secondary"
                            className="font-semibold text-muted-foreground"
                          >
                            Draft Slip
                          </Badge>
                        </TableCell>
                        <TableCell className="px-3.5 text-right">
                          {canVerifyPayroll || user?.empId === row.emp.id ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => onOpenPayslip(row.emp.id)}
                              className="h-8 rounded-lg px-3 text-[12px] font-semibold"
                            >
                              {canVerifyPayroll ? 'Verifikasi Slip' : 'Lihat Slip'}
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">Read-only</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
