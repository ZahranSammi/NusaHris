import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  Check,
  ClipboardCheck,
  Clock,
  Edit3,
  Pencil,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { TablePagination } from '@/components/ui/table-pagination'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/context/AuthContext'
import {
  computeDisciplineScore,
  getAttendanceRecord,
} from '@/lib/hrisCalculations'
import type {
  DepartmentName,
  HrisState,
  LeaveRequestStatus,
} from '@/types/hris'

export interface AttendanceViewProps {
  state: HrisState
  deptFilter: DepartmentName | 'ALL'
  onSimulateClock: (empId: string) => void
  onResetAttendance: (empId: string) => void
  onOpenLeaveModal: () => void
  onOpenEditLeave: (reqId: string) => void
  onOpenDeleteLeave: (reqId: string) => void
  onOpenEditAttendance: (empId: string) => void
  onDecideLeave: (reqId: string, approved: boolean) => void
}

function getLeaveStatusBadgeClass(status: LeaveRequestStatus): string {
  if (status === 'Disetujui') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
  }
  if (status === 'Ditolak') {
    return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
  }
  return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
}

export function AttendanceView({
  state,
  deptFilter,
  onSimulateClock,
  onResetAttendance,
  onOpenLeaveModal,
  onOpenEditLeave,
  onOpenDeleteLeave,
  onOpenEditAttendance,
  onDecideLeave,
}: AttendanceViewProps) {
  const { user, can } = useAuth()
  const canUpdateAtt = can('attendance:update')
  const canResetAtt = can('attendance:reset')
  const canDecideLeave = can('leave:decide')
  const isHrAdmin = user?.roleCode === 'HR_ADMIN'
  const [activeTab, setActiveTab] = useState<'summary' | 'requests'>('summary')
  const [selectedClockId, setSelectedClockId] = useState<string>('')
  const [summaryPageSize, setSummaryPageSize] = useState(20)
  const [summaryPageState, setSummaryPageState] = useState<{
    key: string
    page: number
  }>({ key: deptFilter, page: 1 })
  const [reqPageSize, setReqPageSize] = useState(20)
  const [reqPageState, setReqPageState] = useState<{
    key: string
    page: number
  }>({ key: deptFilter, page: 1 })

  const employeeById = useMemo(
    () => new Map(state.employees.map((e) => [e.id, e])),
    [state.employees],
  )

  const employees = useMemo(
    () =>
      state.employees.filter(
        (e) => deptFilter === 'ALL' || e.department === deptFilter,
      ),
    [state.employees, deptFilter],
  )

  const summaryTotalPages = Math.max(
    1,
    Math.ceil(employees.length / summaryPageSize),
  )
  const summaryPage = Math.min(
    summaryPageState.key === deptFilter ? summaryPageState.page : 1,
    summaryTotalPages,
  )
  const pagedEmployees = useMemo(
    () =>
      employees.slice(
        (summaryPage - 1) * summaryPageSize,
        summaryPage * summaryPageSize,
      ),
    [employees, summaryPage, summaryPageSize],
  )

  const clockEmployees = useMemo(() => {
    const myEmpId = user?.empId
    if (!myEmpId) return []
    return state.employees.filter((e) => e.id === myEmpId)
  }, [state.employees, user])

  const activeClockEmpId = useMemo(() => {
    if (selectedClockId && clockEmployees.some((e) => e.id === selectedClockId)) {
      return selectedClockId
    }
    return clockEmployees[0]?.id ?? ''
  }, [selectedClockId, clockEmployees])

  const selectedClockEmp = useMemo(
    () => clockEmployees.find((e) => e.id === activeClockEmpId),
    [clockEmployees, activeClockEmpId],
  )
  const selectedClockAtt = activeClockEmpId
    ? getAttendanceRecord(state, activeClockEmpId)
    : null

  const filteredRequests = useMemo(
    () =>
      state.leaveRequests.filter((r) => {
        const emp = employeeById.get(r.empId)
        if (!emp) return false
        return deptFilter === 'ALL' || emp.department === deptFilter
      }),
    [state.leaveRequests, employeeById, deptFilter],
  )

  const reqTotalPages = Math.max(
    1,
    Math.ceil(filteredRequests.length / reqPageSize),
  )
  const reqPage = Math.min(
    reqPageState.key === deptFilter ? reqPageState.page : 1,
    reqTotalPages,
  )
  const pagedRequests = useMemo(
    () =>
      filteredRequests.slice(
        (reqPage - 1) * reqPageSize,
        reqPage * reqPageSize,
      ),
    [filteredRequests, reqPage, reqPageSize],
  )

  const totalOvertime = useMemo(
    () =>
      employees.reduce(
        (sum, e) => sum + getAttendanceRecord(state, e.id).overtimeHours,
        0,
      ),
    [employees, state],
  )
  const totalLate = useMemo(
    () =>
      employees.reduce(
        (sum, e) => sum + getAttendanceRecord(state, e.id).late,
        0,
      ),
    [employees, state],
  )
  const totalAlpha = useMemo(
    () =>
      employees.reduce(
        (sum, e) => sum + getAttendanceRecord(state, e.id).alpha,
        0,
      ),
    [employees, state],
  )
  const pendingReqCount = useMemo(
    () => filteredRequests.filter((r) => r.status === 'Menunggu').length,
    [filteredRequests],
  )

  const selectedClockLabel =
    selectedClockEmp && selectedClockAtt
      ? `${selectedClockEmp.name} (In: ${selectedClockAtt.todayIn} | Out: ${selectedClockAtt.todayOut})`
      : 'Akun belum ditautkan ke NIP'

  const clockBtnLabel =
    selectedClockAtt?.todayIn === '-'
      ? 'Clock-In Sekarang'
      : selectedClockAtt?.todayOut === '-'
        ? 'Clock-Out Sekarang'
        : 'Perbarui Jam Pulang'

  return (
    <div className="space-y-5">
      {/* Live Clock-In / Clock-Out Banner */}
      <Card className="gap-0 rounded-2xl border-l-4 border-l-primary py-0 shadow-none ring-1 ring-border">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EFEFFD] text-[#5B4CE6] dark:bg-indigo-500/20 dark:text-indigo-300">
              <Clock className="size-5" />
            </div>
            <div>
              <div className="text-[15px] font-bold text-foreground">
                Terminal Presensi Harian (Live Clock-In / Clock-Out)
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Setiap klik langsung menyimpan jam masuk/pulang dan memperbarui
                grafik beban harian di PostgreSQL.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={activeClockEmpId}
              onValueChange={(v) => {
                if (v !== null) setSelectedClockId(String(v))
              }}
              disabled={clockEmployees.length === 0}
            >
              <SelectTrigger
                className="min-w-[260px] max-w-[330px] text-xs"
                aria-label="Akun presensi pribadi"
              >
                <SelectValue>{selectedClockLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {clockEmployees.map((e) => {
                  const att = getAttendanceRecord(state, e.id)
                  return (
                    <SelectItem key={e.id} value={e.id}>
                      {e.name} (In: {att.todayIn} | Out: {att.todayOut})
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>

            <Button
              size="sm"
              disabled={!activeClockEmpId}
              onClick={() => {
                if (activeClockEmpId) onSimulateClock(activeClockEmpId)
              }}
            >
              <Clock className="size-3.5" />
              {clockBtnLabel}
            </Button>

            <Button
              variant="outline"
              size="sm"
              disabled={
                state.employees.length === 0 || (!isHrAdmin && !user?.empId)
              }
              title={
                !isHrAdmin && !user?.empId
                  ? 'Akun belum ditautkan ke NIP karyawan'
                  : undefined
              }
              onClick={onOpenLeaveModal}
            >
              <Plus className="size-3.5" />
              Ajukan Cuti / Lembur
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="gap-1.5 rounded-2xl px-5 py-4 shadow-none ring-1 ring-border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Hari Kerja Standar
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-[#EFEFFD] text-[#5B4CE6] dark:bg-indigo-500/20 dark:text-indigo-300">
              <CalendarDays className="size-4" />
            </span>
          </div>
          <div className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
            {state.company.workDays} Hari
          </div>
          <div className="text-xs text-muted-foreground">
            Periode {state.company.period}
          </div>
        </Card>

        <Card className="gap-1.5 rounded-2xl px-5 py-4 shadow-none ring-1 ring-border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Total Jam Lembur
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <Timer className="size-4" />
            </span>
          </div>
          <div className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
            {totalOvertime.toLocaleString('id-ID')} Jam
          </div>
          <div className="text-xs text-muted-foreground">
            Otomatis dihitung ke Upah Lembur Payroll
          </div>
        </Card>

        <Card className="gap-1.5 rounded-2xl px-5 py-4 shadow-none ring-1 ring-border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Keterlambatan &amp; Alpha
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
              <AlertTriangle className="size-4" />
            </span>
          </div>
          <div className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
            {totalLate.toLocaleString('id-ID')}x / {totalAlpha.toLocaleString('id-ID')} hr
          </div>
          <div className="text-xs text-muted-foreground">
            Mempengaruhi skor disiplin &amp; potongan gaji
          </div>
        </Card>

        <Card className="gap-1.5 rounded-2xl px-5 py-4 shadow-none ring-1 ring-border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Pengajuan Cuti / Lembur
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
              <CalendarClock className="size-4" />
            </span>
          </div>
          <div className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
            {pendingReqCount.toLocaleString('id-ID')} Menunggu
          </div>
          <div className="text-xs text-muted-foreground">
            Dari total {filteredRequests.length.toLocaleString('id-ID')} pengajuan di database
          </div>
        </Card>
      </div>

      {/* Sub-module Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(String(v) as 'summary' | 'requests')}
      >
        <TabsList className="h-9 bg-secondary p-1">
          <TabsTrigger value="summary" className="px-3 text-xs font-semibold">
            <ClipboardCheck className="size-3.5" />
            Rekap Kehadiran ({employees.length.toLocaleString('id-ID')})
          </TabsTrigger>
          <TabsTrigger value="requests" className="px-3 text-xs font-semibold">
            <CalendarClock className="size-3.5" />
            CRUD Cuti &amp; Lembur ({filteredRequests.length.toLocaleString('id-ID')})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="mt-4">
          <Card className="gap-0 rounded-2xl py-0 shadow-none ring-1 ring-border">
            <CardHeader className="border-b border-border/80 px-5 py-4">
              <CardTitle className="text-[15px] font-bold">
                Rekapitulasi Kehadiran, Keterlambatan &amp; Jam Lembur
              </CardTitle>
              <CardDescription className="text-xs">
                Update atau reset rekap kehadiran langsung menyinkronkan Slip Gaji
                di Modul Penggajian.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-secondary/70 hover:bg-secondary/70">
                    <TableHead className="px-4 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Karyawan
                    </TableHead>
                    <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Hari Ini (In / Out)
                    </TableHead>
                    <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Hadir
                    </TableHead>
                    <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Telat
                    </TableHead>
                    <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Cuti / Sakit
                    </TableHead>
                    <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Alpha
                    </TableHead>
                    <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Lembur
                    </TableHead>
                    <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Disiplin
                    </TableHead>
                    <TableHead className="px-4 text-right text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Aksi
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employees.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={9}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        Belum ada data karyawan. Tambahkan karyawan di Master SDM
                        terlebih dahulu.
                      </TableCell>
                    </TableRow>
                  ) : (
                    pagedEmployees.map((emp) => {
                      const att = getAttendanceRecord(state, emp.id)
                      const disc = computeDisciplineScore(att)
                      const discClass =
                        disc >= 90
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : disc >= 75
                            ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300'
                            : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'

                      return (
                        <TableRow key={emp.id}>
                          <TableCell className="whitespace-normal px-4 py-3">
                            <div className="font-semibold text-foreground">
                              {emp.name}
                            </div>
                            <div className="text-[11.5px] text-muted-foreground">
                              {emp.department} • Sisa cuti: {emp.leaveQuota} hr
                            </div>
                          </TableCell>
                          <TableCell className="px-3 py-3">
                            <Badge
                              variant="outline"
                              className={`font-mono text-[11.5px] tabular-nums ${
                                att.todayOut === '-'
                                  ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                              }`}
                            >
                              {att.todayIn} → {att.todayOut}
                            </Badge>
                          </TableCell>
                          <TableCell className="px-3 py-3 font-mono text-[13px] whitespace-nowrap tabular-nums">
                            <span className="font-bold text-foreground">
                              {att.present}
                            </span>
                            <span className="text-muted-foreground">
                              /{state.company.workDays}
                            </span>
                          </TableCell>
                          <TableCell className="px-3 py-3 font-mono text-[12.5px] whitespace-nowrap tabular-nums">
                            {att.late > 0 ? (
                              <Badge
                                variant="outline"
                                className="border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                              >
                                {att.late}x
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">0</span>
                            )}
                          </TableCell>
                          <TableCell className="px-3 py-3 font-mono text-[12.5px] whitespace-nowrap tabular-nums text-muted-foreground">
                            {att.leave} C / {att.sick} S
                          </TableCell>
                          <TableCell className="px-3 py-3 font-mono text-[12.5px] whitespace-nowrap tabular-nums">
                            {att.alpha > 0 ? (
                              <Badge
                                variant="outline"
                                className="border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                              >
                                {att.alpha} hr
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">0</span>
                            )}
                          </TableCell>
                          <TableCell className="px-3 py-3 font-mono text-[13px] font-bold whitespace-nowrap tabular-nums text-foreground">
                            {att.overtimeHours} jam
                          </TableCell>
                          <TableCell className="px-3 py-3">
                            <Badge
                              variant="outline"
                              className={`font-mono tabular-nums ${discClass}`}
                            >
                              {disc}/100
                            </Badge>
                          </TableCell>
                          <TableCell className="px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              {canUpdateAtt && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => onOpenEditAttendance(emp.id)}
                                  className="text-xs"
                                >
                                  <Edit3 className="size-3.5" />
                                  Edit
                                </Button>
                              )}
                              {canResetAtt && (
                                <Button
                                  variant="outline"
                                  size="icon-sm"
                                  title="Reset absensi ke 0"
                                  aria-label={`Reset absensi ${emp.name}`}
                                  onClick={() => onResetAttendance(emp.id)}
                                >
                                  <RotateCcw className="size-3.5" />
                                </Button>
                              )}
                              {!canUpdateAtt && !canResetAtt && (
                                <span className="text-xs text-muted-foreground">Read-only</span>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
              <TablePagination
                totalItems={employees.length}
                page={summaryPage}
                pageSize={summaryPageSize}
                onPageChange={(next) =>
                  setSummaryPageState({ key: deptFilter, page: next })
                }
                onPageSizeChange={setSummaryPageSize}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="requests" className="mt-4">
          <Card className="gap-0 rounded-2xl py-0 shadow-none ring-1 ring-border">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-border/80 px-5 py-4">
              <div>
                <CardTitle className="text-[15px] font-bold">
                  Permohonan Cuti &amp; Surat Perintah Lembur (SPL)
                </CardTitle>
                <CardDescription className="text-xs">
                  Tambah, ubah, setujui/tolak, atau hapus pengajuan. Menghapus
                  pengajuan yang sudah Disetujui otomatis mengembalikan lembur/kuota
                  cuti di PostgreSQL.
                </CardDescription>
              </div>
              <Button
                size="sm"
                disabled={
                  state.employees.length === 0 || (!isHrAdmin && !user?.empId)
                }
                title={
                  !isHrAdmin && !user?.empId
                    ? 'Akun belum ditautkan ke NIP karyawan'
                    : undefined
                }
                onClick={onOpenLeaveModal}
              >
                <Plus className="size-3.5" />
                Tambah Pengajuan
              </Button>
            </CardHeader>
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-secondary/70 hover:bg-secondary/70">
                    <TableHead className="px-4 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      ID
                    </TableHead>
                    <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Karyawan
                    </TableHead>
                    <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Jenis
                    </TableHead>
                    <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Tanggal / Durasi
                    </TableHead>
                    <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Alasan
                    </TableHead>
                    <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Status
                    </TableHead>
                    <TableHead className="px-4 text-right text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                      Aksi CRUD
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRequests.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        Belum ada pengajuan cuti atau lembur di database.
                      </TableCell>
                    </TableRow>
                  ) : (
                    pagedRequests.map((req) => {
                      const emp = employeeById.get(req.empId)
                      return (
                        <TableRow key={req.id}>
                          <TableCell className="px-4 py-3 font-mono text-xs whitespace-nowrap tabular-nums text-muted-foreground">
                            {req.id}
                          </TableCell>
                          <TableCell className="whitespace-normal px-3 py-3">
                            <div className="font-semibold text-foreground">
                              {emp?.name ?? req.empId}
                            </div>
                            <div className="text-[11.5px] text-muted-foreground">
                              {emp?.department ?? ''}
                            </div>
                          </TableCell>
                          <TableCell className="px-3 py-3 text-[13px] font-semibold whitespace-nowrap text-foreground">
                            {req.type}
                          </TableCell>
                          <TableCell className="px-3 py-3 font-mono text-[12px] whitespace-nowrap tabular-nums text-foreground">
                            {req.dateRange}
                          </TableCell>
                          <TableCell className="max-w-[230px] whitespace-normal px-3 py-3 text-[12.5px] text-muted-foreground">
                            {req.reason}
                          </TableCell>
                          <TableCell className="px-3 py-3">
                            <Badge
                              variant="outline"
                              className={getLeaveStatusBadgeClass(req.status)}
                            >
                              {req.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              {req.status === 'Menunggu' &&
                                canDecideLeave &&
                                !(user?.empId && req.empId === user.empId) && (
                                  <>
                                    <Button
                                      variant="outline"
                                      size="icon-sm"
                                      title="Setujui"
                                      aria-label={`Setujui ${req.id}`}
                                      onClick={() => onDecideLeave(req.id, true)}
                                      className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                                    >
                                      <Check className="size-3.5" />
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="icon-sm"
                                      title="Tolak"
                                      aria-label={`Tolak ${req.id}`}
                                      onClick={() => onDecideLeave(req.id, false)}
                                      className="border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                                    >
                                      <X className="size-3.5" />
                                    </Button>
                                  </>
                                )}
                              {req.status === 'Menunggu' &&
                                (isHrAdmin || req.empId === user?.empId) && (
                                  <Button
                                    variant="outline"
                                    size="icon-sm"
                                    title="Edit Pengajuan"
                                    aria-label={`Edit ${req.id}`}
                                    onClick={() => onOpenEditLeave(req.id)}
                                  >
                                    <Pencil className="size-3.5" />
                                  </Button>
                                )}
                              {(isHrAdmin ||
                                (req.status === 'Menunggu' &&
                                  req.empId === user?.empId)) && (
                                <Button
                                  variant="outline"
                                  size="icon-sm"
                                  title="Hapus Pengajuan"
                                  aria-label={`Hapus ${req.id}`}
                                  onClick={() => onOpenDeleteLeave(req.id)}
                                  className="border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/15"
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
              <TablePagination
                totalItems={filteredRequests.length}
                page={reqPage}
                pageSize={reqPageSize}
                onPageChange={(next) =>
                  setReqPageState({ key: deptFilter, page: next })
                }
                onPageSizeChange={setReqPageSize}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
