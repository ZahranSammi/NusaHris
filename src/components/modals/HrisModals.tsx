import { useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Mail,
  Pencil,
  Printer,
  Settings2,
  Trash2,
  UserPlus,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/context/AuthContext'
import type {
  AttendanceUpdatePayload,
  CompensationUpdatePayload,
  EmployeeCreatePayload,
  EmployeeUpdatePayload,
  LeaveRequestPayload,
} from '@/lib/api'
import {
  computeDisciplineScore,
  computePayroll,
  formatIDR,
  getAttendanceRecord,
  getInitials,
} from '@/lib/hrisCalculations'
import {
  DEPARTMENTS,
  type ActiveModal,
  type CompanyInfo,
  type ComputedPayroll,
  type DepartmentName,
  type EmploymentStatus,
  type HrisState,
  type LeaveRequestType,
  type PayrollStatus,
} from '@/types/hris'

export interface HrisModalsProps {
  state: HrisState
  modal: ActiveModal
  onClose: () => void
  onOpenModal: (next: ActiveModal) => void
  onUpdateCompany: (payload: CompanyInfo) => Promise<void>
  onAddEmployee: (payload: EmployeeCreatePayload) => Promise<void>
  onUpdateEmployee: (id: string, payload: EmployeeUpdatePayload) => Promise<void>
  onDeleteEmployee: (id: string) => Promise<void>
  onUpdateAttendance: (empId: string, payload: AttendanceUpdatePayload) => Promise<void>
  onAddLeaveRequest: (payload: LeaveRequestPayload) => Promise<void>
  onUpdateLeaveRequest: (id: string, payload: LeaveRequestPayload) => Promise<void>
  onDeleteLeaveRequest: (id: string) => Promise<void>
  onUpdateCompensation: (empId: string, payload: CompensationUpdatePayload) => Promise<void>
  onUpdatePayrollStatus: (empId: string, status: PayrollStatus) => Promise<void>
  onPrintPayslip: (empId: string) => void
}

function getErrMsg(err: unknown): string {
  return err instanceof Error ? err.message : 'Gagal menyimpan perubahan.'
}

function payrollStatusBadgeClass(status: PayrollStatus): string {
  if (status === 'Dibayarkan') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
  }
  if (status === 'Terverifikasi') {
    return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30'
  }
  return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
}

export function PayslipDocument({
  pay,
  company,
}: {
  pay: ComputedPayroll
  company: CompanyInfo
}) {
  return (
    <div className="space-y-5 rounded-xl border border-border bg-card p-5 text-card-foreground">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-[#141524] text-white dark:bg-indigo-600">
              <Building2 className="size-4" />
            </div>
            <h3 className="text-base font-bold tracking-tight">{company.name}</h3>
          </div>
          <p className="text-xs text-muted-foreground">{company.address}</p>
          <p className="font-mono text-[11px] text-muted-foreground">
            NPWP: {company.npwp}
          </p>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Slip Gaji Resmi
          </p>
          <p className="text-sm font-bold text-foreground">
            Periode {company.period}
          </p>
          <div className="mt-1.5 flex sm:justify-end">
            <Badge
              variant="outline"
              className={payrollStatusBadgeClass(pay.emp.payrollStatus)}
            >
              {pay.emp.payrollStatus}
            </Badge>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-lg bg-muted/50 p-3.5 text-xs sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Nama Karyawan</span>
            <span className="font-semibold text-foreground">{pay.emp.name}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">NIP</span>
            <span className="font-mono font-medium text-foreground">
              {pay.emp.id}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Jabatan</span>
            <span className="text-right font-medium text-foreground">
              {pay.emp.role}
            </span>
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Departemen</span>
            <span className="font-medium text-foreground">
              {pay.emp.department}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Kehadiran &amp; Lembur</span>
            <span className="tabular-nums font-medium text-foreground">
              {pay.att.present}/{company.workDays} hr • {pay.att.overtimeHours}{' '}
              jam lembur
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Skor Disiplin (M1)</span>
            <span className="tabular-nums font-semibold text-foreground">
              {pay.disciplineScore} / 100 ({pay.attendanceRatePct}%)
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-border p-3.5">
          <p className="mb-3 text-xs font-semibold tracking-wide text-emerald-700 uppercase dark:text-emerald-400">
            Penerimaan (Earnings)
          </p>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Gaji Pokok</span>
              <span className="font-medium whitespace-nowrap tabular-nums">
                {formatIDR(pay.baseSalary)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Tunjangan Tetap</span>
              <span className="font-medium whitespace-nowrap tabular-nums">
                {formatIDR(pay.fixedAllowance)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                Makan &amp; Transport ({pay.att.present} hr)
              </span>
              <span className="font-medium whitespace-nowrap tabular-nums">
                {formatIDR(pay.mealTransport)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                Upah Lembur ({pay.att.overtimeHours} jam)
              </span>
              <span className="font-medium whitespace-nowrap tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatIDR(pay.overtimePay)}
              </span>
            </div>
            <Separator className="my-2" />
            <div className="flex items-center justify-between gap-2 font-semibold text-foreground">
              <span>Total Bruto</span>
              <span className="whitespace-nowrap tabular-nums">
                {formatIDR(pay.grossIncome)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border p-3.5">
          <p className="mb-3 text-xs font-semibold tracking-wide text-rose-700 uppercase dark:text-rose-400">
            Potongan (Deductions)
          </p>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">BPJS Kesehatan (1%)</span>
              <span className="font-medium whitespace-nowrap tabular-nums">
                {formatIDR(pay.bpjsKes)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                BPJS Ketenagakerjaan (3%)
              </span>
              <span className="font-medium whitespace-nowrap tabular-nums">
                {formatIDR(pay.bpjsTk)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                Potongan Alpha ({pay.att.alpha} hari)
              </span>
              <span className="font-medium whitespace-nowrap tabular-nums">
                {formatIDR(pay.alphaDeduction)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                Potongan Terlambat ({pay.att.late}x)
              </span>
              <span className="font-medium whitespace-nowrap tabular-nums">
                {formatIDR(pay.lateDeduction)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Estimasi PPh 21</span>
              <span className="font-medium whitespace-nowrap tabular-nums">
                {formatIDR(pay.pph21)}
              </span>
            </div>
            <Separator className="my-2" />
            <div className="flex items-center justify-between gap-2 font-semibold text-rose-600 dark:text-rose-400">
              <span>Total Potongan</span>
              <span className="whitespace-nowrap tabular-nums">
                -{formatIDR(pay.totalDeductions)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E3FC] bg-[#F3F2FF] px-4 py-3.5 dark:border-indigo-500/30 dark:bg-indigo-500/15">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-[#5B4CE6] uppercase dark:text-indigo-300">
            Take-Home Pay (Gaji Bersih Diterima)
          </p>
          <p className="text-xs text-muted-foreground">
            Tarif lembur: {formatIDR(pay.overtimeHourlyRate)}/jam (1/173 × 1,5)
          </p>
        </div>
        <p className="text-xl font-bold tracking-tight whitespace-nowrap tabular-nums text-[#5B4CE6] sm:text-2xl dark:text-indigo-200">
          {formatIDR(pay.netPay)}
        </p>
      </div>
    </div>
  )
}

/* -------------------- Add Employee -------------------- */

function AddEmployeeModalBody({
  onClose,
  onAddEmployee,
}: {
  onClose: () => void
  onAddEmployee: HrisModalsProps['onAddEmployee']
}) {
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [email, setEmail] = useState('')
  const [department, setDepartment] =
    useState<DepartmentName>('Warehouse & Logistics')
  const [status, setStatus] = useState<EmploymentStatus>('Tetap (PKWTT)')
  const [baseSalary, setBaseSalary] = useState('6500000')
  const [fixedAllowance, setFixedAllowance] = useState('1000000')
  const [dailyMealTransport, setDailyMealTransport] = useState('60000')
  const [leaveQuota, setLeaveQuota] = useState('12')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || !role.trim()) return
    setSubmitting(true)
    try {
      await onAddEmployee({
        name: name.trim(),
        role: role.trim(),
        email: email.trim() || undefined,
        department,
        status,
        baseSalary: Math.max(0, Number(baseSalary) || 0),
        fixedAllowance: Math.max(0, Number(fixedAllowance) || 0),
        dailyMealTransport: Math.max(0, Number(dailyMealTransport) || 0),
        leaveQuota: Math.max(0, Number(leaveQuota) || 12),
      })
      onClose()
    } catch (err) {
      toast.error(getErrMsg(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <UserPlus className="size-4 text-[#5B4CE6] dark:text-indigo-400" />
          Tambah Karyawan Baru
        </DialogTitle>
        <DialogDescription>
          Tersimpan langsung ke PostgreSQL dan otomatis membuat baris absensi awal.
        </DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="emp-name">Nama Lengkap</Label>
          <Input
            id="emp-name"
            required
            placeholder="Contoh: Bima Sakti Nugroho"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="emp-role">Jabatan / Posisi</Label>
          <Input
            id="emp-role"
            required
            placeholder="Contoh: Staff Operasional"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="emp-email">Email (opsional)</Label>
          <Input
            id="emp-email"
            type="email"
            placeholder="otomatis jika dikosongkan"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label>Departemen</Label>
          <Select
            value={department}
            onValueChange={(v) => {
              if (v !== null) setDepartment(v as DepartmentName)
            }}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue>{department}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {DEPARTMENTS.map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Status Kerja</Label>
          <Select
            value={status}
            onValueChange={(v) => {
              if (v !== null) setStatus(v as EmploymentStatus)
            }}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue>{status}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Tetap (PKWTT)">Tetap (PKWTT)</SelectItem>
              <SelectItem value="Kontrak (PKWT)">Kontrak (PKWT)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="emp-base">Gaji Pokok (Rp)</Label>
          <Input
            id="emp-base"
            type="number"
            min={0}
            step={100000}
            required
            className="tabular-nums"
            value={baseSalary}
            onChange={(e) => setBaseSalary(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="emp-allow">Tunjangan Tetap (Rp)</Label>
          <Input
            id="emp-allow"
            type="number"
            min={0}
            step={50000}
            required
            className="tabular-nums"
            value={fixedAllowance}
            onChange={(e) => setFixedAllowance(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="emp-daily">Makan &amp; Transport / Hari (Rp)</Label>
          <Input
            id="emp-daily"
            type="number"
            min={0}
            step={5000}
            required
            className="tabular-nums"
            value={dailyMealTransport}
            onChange={(e) => setDailyMealTransport(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="emp-quota">Kuota Cuti Tahunan (Hari)</Label>
          <Input
            id="emp-quota"
            type="number"
            min={0}
            max={60}
            required
            className="tabular-nums"
            value={leaveQuota}
            onChange={(e) => setLeaveQuota(e.target.value)}
          />
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Menyimpan...' : 'Simpan ke PostgreSQL'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/* -------------------- Edit Employee -------------------- */

function EditEmployeeModalBody({
  state,
  empId,
  onClose,
  onUpdateEmployee,
}: {
  state: HrisState
  empId: string
  onClose: () => void
  onUpdateEmployee: HrisModalsProps['onUpdateEmployee']
}) {
  const emp = state.employees.find((e) => e.id === empId)
  const [name, setName] = useState(emp?.name ?? '')
  const [role, setRole] = useState(emp?.role ?? '')
  const [email, setEmail] = useState(emp?.email ?? '')
  const [joinDate, setJoinDate] = useState(emp?.joinDate ?? '2026-12-28')
  const [department, setDepartment] = useState<DepartmentName>(
    emp?.department ?? 'Warehouse & Logistics',
  )
  const [status, setStatus] = useState<EmploymentStatus>(
    emp?.status ?? 'Tetap (PKWTT)',
  )
  const [baseSalary, setBaseSalary] = useState(String(emp?.baseSalary ?? 0))
  const [fixedAllowance, setFixedAllowance] = useState(
    String(emp?.fixedAllowance ?? 0),
  )
  const [dailyMealTransport, setDailyMealTransport] = useState(
    String(emp?.dailyMealTransport ?? 60000),
  )
  const [leaveQuota, setLeaveQuota] = useState(String(emp?.leaveQuota ?? 12))
  const [payrollStatus] = useState<PayrollStatus>(
    emp?.payrollStatus ?? 'Draft',
  )
  const [submitting, setSubmitting] = useState(false)

  if (!emp) return null

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      await onUpdateEmployee(empId, {
        name: name.trim(),
        role: role.trim(),
        email: email.trim(),
        joinDate,
        department,
        status,
        baseSalary: Math.max(0, Number(baseSalary) || 0),
        fixedAllowance: Math.max(0, Number(fixedAllowance) || 0),
        dailyMealTransport: Math.max(0, Number(dailyMealTransport) || 0),
        leaveQuota: Math.max(0, Number(leaveQuota) || 0),
        payrollStatus,
      })
      onClose()
    } catch (err) {
      toast.error(getErrMsg(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Pencil className="size-4 text-[#5B4CE6] dark:text-indigo-400" />
          Edit Karyawan — {emp.id}
        </DialogTitle>
        <DialogDescription>
          Perubahan langsung diperbarui di PostgreSQL dan disinkronkan ke modul
          Absensi serta Penggajian.
        </DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="edit-emp-name">Nama Lengkap</Label>
          <Input
            id="edit-emp-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-emp-role">Jabatan</Label>
          <Input
            id="edit-emp-role"
            required
            value={role}
            onChange={(e) => setRole(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-emp-email">Email</Label>
          <Input
            id="edit-emp-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label>Departemen</Label>
          <Select
            value={department}
            onValueChange={(v) => {
              if (v !== null) setDepartment(v as DepartmentName)
            }}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue>{department}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {DEPARTMENTS.map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Status Kerja</Label>
          <Select
            value={status}
            onValueChange={(v) => {
              if (v !== null) setStatus(v as EmploymentStatus)
            }}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue>{status}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Tetap (PKWTT)">Tetap (PKWTT)</SelectItem>
              <SelectItem value="Kontrak (PKWT)">Kontrak (PKWT)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-emp-join">Tanggal Bergabung</Label>
          <Input
            id="edit-emp-join"
            type="date"
            required
            value={joinDate}
            onChange={(e) => setJoinDate(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label>Status Slip Gaji (Khusus Finance)</Label>
          <Input
            disabled
            value={payrollStatus}
            className="bg-muted/60 text-muted-foreground"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-emp-base">Gaji Pokok (Rp)</Label>
          <Input
            id="edit-emp-base"
            type="number"
            min={0}
            required
            className="tabular-nums"
            value={baseSalary}
            onChange={(e) => setBaseSalary(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-emp-allow">Tunjangan Tetap (Rp)</Label>
          <Input
            id="edit-emp-allow"
            type="number"
            min={0}
            required
            className="tabular-nums"
            value={fixedAllowance}
            onChange={(e) => setFixedAllowance(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-emp-daily">Makan &amp; Transport / Hari</Label>
          <Input
            id="edit-emp-daily"
            type="number"
            min={0}
            required
            className="tabular-nums"
            value={dailyMealTransport}
            onChange={(e) => setDailyMealTransport(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-emp-quota">Sisa Kuota Cuti (Hari)</Label>
          <Input
            id="edit-emp-quota"
            type="number"
            min={0}
            max={60}
            required
            className="tabular-nums"
            value={leaveQuota}
            onChange={(e) => setLeaveQuota(e.target.value)}
          />
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/* -------------------- Delete Employee Confirmation -------------------- */

function DeleteEmployeeModalBody({
  state,
  empId,
  onClose,
  onDeleteEmployee,
}: {
  state: HrisState
  empId: string
  onClose: () => void
  onDeleteEmployee: HrisModalsProps['onDeleteEmployee']
}) {
  const emp = state.employees.find((e) => e.id === empId)
  const [submitting, setSubmitting] = useState(false)
  if (!emp) return null

  async function handleConfirm() {
    setSubmitting(true)
    try {
      await onDeleteEmployee(empId)
      onClose()
    } catch (err) {
      toast.error(getErrMsg(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
          <AlertTriangle className="size-5" />
          Hapus Karyawan Permanen?
        </DialogTitle>
        <DialogDescription>
          Anda akan menghapus <strong>{emp.name}</strong> ({emp.id}) dari
          PostgreSQL. Seluruh data rekap absensi dan pengajuan cuti/lembur milik
          karyawan ini juga akan ikut terhapus (<code className="font-mono">ON DELETE CASCADE</code>).
        </DialogDescription>
      </DialogHeader>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={submitting}
          onClick={handleConfirm}
          className="bg-rose-600 text-white hover:bg-rose-700"
        >
          <Trash2 className="size-4" />
          {submitting ? 'Menghapus...' : 'Ya, Hapus Karyawan'}
        </Button>
      </DialogFooter>
    </div>
  )
}

/* -------------------- Employee 360 -------------------- */

function Employee360ModalBody({
  state,
  empId,
  onClose,
  onOpenModal,
}: {
  state: HrisState
  empId: string
  onClose: () => void
  onOpenModal: (next: ActiveModal) => void
}) {
  const { user, can } = useAuth()
  const emp = state.employees.find((e) => e.id === empId)
  if (!emp) return null

  const pay = computePayroll(state, emp)
  const { att } = pay
  const canViewSlip = user?.roleCode === 'FINANCE' || user?.empId === emp.id

  return (
    <div className="space-y-5">
      <DialogHeader>
        <div className="flex items-center gap-3.5 pr-6">
          <div
            className="flex size-12 shrink-0 items-center justify-center rounded-full text-sm font-bold"
            style={{
              backgroundColor: emp.avatarTint.bg,
              color: emp.avatarTint.text,
            }}
          >
            {getInitials(emp.name)}
          </div>
          <div className="min-w-0">
            <DialogTitle className="text-lg">{emp.name}</DialogTitle>
            <DialogDescription className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <span>{emp.role}</span>
              <span>•</span>
              <span className="font-mono text-xs">{emp.id}</span>
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{emp.department}</Badge>
        <Badge variant="outline">{emp.status}</Badge>
        <Badge
          variant="outline"
          className={payrollStatusBadgeClass(emp.payrollStatus)}
        >
          Payroll: {emp.payrollStatus}
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-muted/40 p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">
            Absensi (Modul 1)
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums">
            {att.present}/{state.company.workDays} hr
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {att.late} telat • {att.alpha} alpha
          </p>
        </div>

        <div className="rounded-xl border border-border bg-muted/40 p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">
            Lembur &amp; Disiplin
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {pay.disciplineScore}/100
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {att.overtimeHours} jam ({formatIDR(pay.overtimePay)})
          </p>
        </div>

        <div className="rounded-xl border border-border bg-muted/40 p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">
            Take-Home Pay (Modul 2)
          </p>
          <p className="mt-1 text-lg font-bold whitespace-nowrap tabular-nums text-[#5B4CE6] dark:text-indigo-300">
            {formatIDR(pay.netPay)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Bruto {formatIDR(pay.grossIncome)}
          </p>
        </div>
      </div>

      <div className="space-y-2 rounded-xl border border-border p-4 text-xs">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Mail className="size-3.5 shrink-0" />
            <span className="truncate text-foreground">{emp.email}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Tanggal Bergabung</span>
            <span className="font-mono font-medium text-foreground">
              {emp.joinDate}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Gaji Pokok</span>
            <span className="font-medium whitespace-nowrap tabular-nums text-foreground">
              {formatIDR(emp.baseSalary)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Sisa Kuota Cuti</span>
            <span className="font-medium tabular-nums text-foreground">
              {emp.leaveQuota} hari
            </span>
          </div>
        </div>
      </div>

      <DialogFooter className="sm:justify-between">
        <Button type="button" variant="outline" onClick={onClose}>
          Tutup
        </Button>
        <div className="flex flex-wrap gap-2">
          {can('employees:update') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenModal({ type: 'edit-employee', empId: emp.id })}
            >
              <Pencil className="size-3.5" />
              Edit SDM
            </Button>
          )}
          {can('attendance:update') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                onOpenModal({ type: 'edit-attendance', empId: emp.id })
              }
            >
              <CalendarClock className="size-3.5" />
              Edit Absensi
            </Button>
          )}
          {canViewSlip && (
            <Button
              type="button"
              size="sm"
              onClick={() => onOpenModal({ type: 'payslip', empId: emp.id })}
            >
              <Wallet className="size-3.5" />
              Slip Gaji
            </Button>
          )}
        </div>
      </DialogFooter>
    </div>
  )
}

/* -------------------- Edit Attendance -------------------- */

function EditAttendanceModalBody({
  state,
  empId,
  onClose,
  onUpdateAttendance,
}: {
  state: HrisState
  empId: string
  onClose: () => void
  onUpdateAttendance: HrisModalsProps['onUpdateAttendance']
}) {
  const emp = state.employees.find((e) => e.id === empId)
  const att = getAttendanceRecord(state, empId)

  const [present, setPresent] = useState(String(att.present))
  const [overtimeHours, setOvertimeHours] = useState(String(att.overtimeHours))
  const [late, setLate] = useState(String(att.late))
  const [alpha, setAlpha] = useState(String(att.alpha))
  const [leave, setLeave] = useState(String(att.leave))
  const [sick, setSick] = useState(String(att.sick))
  const [method, setMethod] = useState(att.method)
  const [submitting, setSubmitting] = useState(false)

  if (!emp) return null

  const workDays = state.company.workDays || 22
  const previewDiscipline = computeDisciplineScore({
    ...att,
    late: Math.max(0, Number(late) || 0),
    alpha: Math.max(0, Number(alpha) || 0),
  })

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      await onUpdateAttendance(empId, {
        present: Math.max(0, Math.min(workDays, Number(present) || 0)),
        overtimeHours: Math.max(0, Number(overtimeHours) || 0),
        late: Math.max(0, Number(late) || 0),
        alpha: Math.max(0, Number(alpha) || 0),
        leave: Math.max(0, Number(leave) || 0),
        sick: Math.max(0, Number(sick) || 0),
        method: method.trim() || 'Web Geo-Tagging',
      })
      onClose()
    } catch (err) {
      toast.error(getErrMsg(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <CalendarClock className="size-4 text-[#5B4CE6] dark:text-indigo-400" />
          Edit Rekap Kehadiran — {emp.name}
        </DialogTitle>
        <DialogDescription>
          Perubahan disimpan ke PostgreSQL dan langsung menghitung ulang gaji.
        </DialogDescription>
      </DialogHeader>

      <div className="flex items-center justify-between rounded-xl border border-[#E5E3FC] bg-[#F3F2FF] px-3.5 py-2.5 text-xs dark:border-indigo-500/30 dark:bg-indigo-500/15">
        <span className="font-medium text-[#5B4CE6] dark:text-indigo-200">
          Preview Skor Disiplin
        </span>
        <span className="font-bold tabular-nums text-[#5B4CE6] dark:text-indigo-200">
          {previewDiscipline} / 100
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="att-present">Hadir (maks {workDays})</Label>
          <Input
            id="att-present"
            type="number"
            min={0}
            max={workDays}
            required
            className="tabular-nums"
            value={present}
            onChange={(e) => setPresent(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="att-ot">Lembur (Jam)</Label>
          <Input
            id="att-ot"
            type="number"
            min={0}
            max={200}
            required
            className="tabular-nums"
            value={overtimeHours}
            onChange={(e) => setOvertimeHours(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="att-late">Terlambat (Kali)</Label>
          <Input
            id="att-late"
            type="number"
            min={0}
            max={31}
            required
            className="tabular-nums"
            value={late}
            onChange={(e) => setLate(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="att-alpha">Alpha (Hari)</Label>
          <Input
            id="att-alpha"
            type="number"
            min={0}
            max={31}
            required
            className="tabular-nums"
            value={alpha}
            onChange={(e) => setAlpha(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="att-leave">Cuti (Hari)</Label>
          <Input
            id="att-leave"
            type="number"
            min={0}
            max={31}
            required
            className="tabular-nums"
            value={leave}
            onChange={(e) => setLeave(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="att-sick">Sakit (Hari)</Label>
          <Input
            id="att-sick"
            type="number"
            min={0}
            max={31}
            required
            className="tabular-nums"
            value={sick}
            onChange={(e) => setSick(e.target.value)}
          />
        </div>

        <div className="space-y-1.5 sm:col-span-3">
          <Label htmlFor="att-method">Metode Presensi</Label>
          <Input
            id="att-method"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          />
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Menyimpan...' : 'Simpan & Sinkronkan'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/* -------------------- Add / Edit Leave Request -------------------- */

function LeaveRequestModalBody({
  state,
  editingReqId,
  onClose,
  onAddLeaveRequest,
  onUpdateLeaveRequest,
}: {
  state: HrisState
  editingReqId?: string
  onClose: () => void
  onAddLeaveRequest: HrisModalsProps['onAddLeaveRequest']
  onUpdateLeaveRequest: HrisModalsProps['onUpdateLeaveRequest']
}) {
  const { user } = useAuth()
  const isHrAdmin = user?.roleCode === 'HR_ADMIN'
  const selectableEmployees = isHrAdmin
    ? state.employees
    : state.employees.filter((e) => e.id === user?.empId)

  const existing = editingReqId
    ? state.leaveRequests.find((r) => r.id === editingReqId)
    : undefined
  const defaultEmp = selectableEmployees[0]

  const [empId, setEmpId] = useState(existing?.empId ?? defaultEmp?.id ?? '')
  const [type, setType] = useState<LeaveRequestType>(
    existing?.type ?? 'Lembur Operasional',
  )
  const [amount, setAmount] = useState(String(existing?.amount ?? 3))
  const [dateText, setDateText] = useState(
    existing
      ? existing.dateRange.replace(/\s*\(\d+\s*(Jam|Hari)\)\s*$/i, '')
      : '29 Des 2026',
  )
  const [reason, setReason] = useState(existing?.reason ?? '')
  const [empSearch, setEmpSearch] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const selectedEmp =
    state.employees.find((e) => e.id === empId) ?? defaultEmp
  const unitLabel = type === 'Lembur Operasional' ? 'Jam' : 'Hari'

  const filteredEmpOptions = useMemo(() => {
    const q = empSearch.trim().toLowerCase()
    const matches = q
      ? selectableEmployees.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.id.toLowerCase().includes(q) ||
            e.department.toLowerCase().includes(q),
        )
      : selectableEmployees
    const limited = matches.slice(0, 50)
    if (selectedEmp && !limited.some((e) => e.id === selectedEmp.id)) {
      return [selectedEmp, ...limited.slice(0, 49)]
    }
    return limited
  }, [selectableEmployees, empSearch, selectedEmp])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!selectedEmp || !dateText.trim() || !reason.trim()) return
    const numAmount = Math.max(1, Number(amount) || 1)
    const payload: LeaveRequestPayload = {
      empId: selectedEmp.id,
      type,
      amount: numAmount,
      dateRange: `${dateText.trim()} (${numAmount} ${unitLabel})`,
      reason: reason.trim(),
    }

    setSubmitting(true)
    try {
      if (existing) {
        await onUpdateLeaveRequest(existing.id, payload)
      } else {
        await onAddLeaveRequest(payload)
      }
      onClose()
    } catch (err) {
      toast.error(getErrMsg(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <ClipboardCheck className="size-4 text-[#5B4CE6] dark:text-indigo-400" />
          {existing
            ? `Edit Pengajuan — ${existing.id}`
            : 'Ajukan Cuti / Lembur Operasional'}
        </DialogTitle>
        <DialogDescription>
          Pengajuan tersimpan ke PostgreSQL dengan status awal Menunggu approval HR.
        </DialogDescription>
      </DialogHeader>

      {selectableEmployees.length === 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Akun Anda belum ditautkan ke NIP karyawan. Hubungi{' '}
            <strong>HR Admin</strong> (menu <em>User &amp; Audit</em>) untuk
            menautkan akun login ke data karyawan sebelum mengajukan cuti/lembur.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Karyawan</Label>
          {selectableEmployees.length > 50 && (
            <Input
              type="search"
              value={empSearch}
              onChange={(e) => setEmpSearch(e.target.value)}
              placeholder={`Cari dari ${selectableEmployees.length.toLocaleString('id-ID')} karyawan (nama, NIP, dept)...`}
              className="h-8 text-xs"
            />
          )}
          <Select
            value={empId}
            onValueChange={(v) => {
              if (v !== null) setEmpId(v)
            }}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue>
                {selectedEmp
                  ? `${selectedEmp.name} — ${selectedEmp.department}`
                  : 'Pilih karyawan'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {filteredEmpOptions.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.name} — {e.department}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectableEmployees.length > 50 && (
            <p className="text-[11px] text-muted-foreground">
              Menampilkan maks. 50 opsi agar pilihan tetap ringan. Ketik nama atau
              NIP untuk mempersempit.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label>Jenis Pengajuan</Label>
          <Select
            value={type}
            onValueChange={(v) => {
              if (v !== null) {
                const next = v as LeaveRequestType
                setType(next)
                if (!existing) setAmount(next === 'Lembur Operasional' ? '3' : '1')
              }
            }}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue>{type}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Lembur Operasional">
                Lembur Operasional
              </SelectItem>
              <SelectItem value="Cuti Tahunan">Cuti Tahunan</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="leave-amount">Durasi ({unitLabel})</Label>
          <Input
            id="leave-amount"
            type="number"
            min={1}
            max={31}
            required
            className="tabular-nums"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="leave-date">Tanggal Pelaksanaan</Label>
          <Input
            id="leave-date"
            required
            value={dateText}
            onChange={(e) => setDateText(e.target.value)}
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="leave-reason">Alasan / Keterangan</Label>
          <Textarea
            id="leave-reason"
            rows={2}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={submitting || !selectedEmp}>
          {submitting
            ? 'Menyimpan...'
            : existing
              ? 'Simpan Perubahan'
              : 'Kirim Pengajuan'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/* -------------------- Delete Leave Request Confirmation -------------------- */

function DeleteLeaveModalBody({
  state,
  reqId,
  onClose,
  onDeleteLeaveRequest,
}: {
  state: HrisState
  reqId: string
  onClose: () => void
  onDeleteLeaveRequest: HrisModalsProps['onDeleteLeaveRequest']
}) {
  const req = state.leaveRequests.find((r) => r.id === reqId)
  const [submitting, setSubmitting] = useState(false)
  if (!req) return null

  async function handleConfirm() {
    setSubmitting(true)
    try {
      await onDeleteLeaveRequest(reqId)
      onClose()
    } catch (err) {
      toast.error(getErrMsg(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
          <AlertTriangle className="size-5" />
          Hapus Pengajuan {req.id}?
        </DialogTitle>
        <DialogDescription>
          Pengajuan <strong>{req.type}</strong> ({req.dateRange}) akan dihapus
          dari PostgreSQL.
          {req.status === 'Disetujui'
            ? ' Karena status sebelumnya Disetujui, jam lembur / kuota cuti karyawan akan dikembalikan otomatis.'
            : ''}
        </DialogDescription>
      </DialogHeader>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={submitting}
          onClick={handleConfirm}
          className="bg-rose-600 text-white hover:bg-rose-700"
        >
          <Trash2 className="size-4" />
          {submitting ? 'Menghapus...' : 'Ya, Hapus Pengajuan'}
        </Button>
      </DialogFooter>
    </div>
  )
}

/* -------------------- Edit Compensation (Payroll Update) -------------------- */

function EditCompensationModalBody({
  state,
  empId,
  onClose,
  onUpdateCompensation,
}: {
  state: HrisState
  empId: string
  onClose: () => void
  onUpdateCompensation: HrisModalsProps['onUpdateCompensation']
}) {
  const emp = state.employees.find((e) => e.id === empId)
  const [baseSalary, setBaseSalary] = useState(String(emp?.baseSalary ?? 0))
  const [fixedAllowance, setFixedAllowance] = useState(
    String(emp?.fixedAllowance ?? 0),
  )
  const [dailyMealTransport, setDailyMealTransport] = useState(
    String(emp?.dailyMealTransport ?? 60000),
  )
  const [payrollStatus, setPayrollStatus] = useState<PayrollStatus>(
    emp?.payrollStatus ?? 'Draft',
  )
  const [submitting, setSubmitting] = useState(false)

  if (!emp) return null

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      await onUpdateCompensation(empId, {
        baseSalary: Math.max(0, Number(baseSalary) || 0),
        fixedAllowance: Math.max(0, Number(fixedAllowance) || 0),
        dailyMealTransport: Math.max(0, Number(dailyMealTransport) || 0),
        payrollStatus,
      })
      onClose()
    } catch (err) {
      toast.error(getErrMsg(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Wallet className="size-4 text-[#5B4CE6] dark:text-indigo-400" />
          Edit Komponen Gaji — {emp.name}
        </DialogTitle>
        <DialogDescription>
          Perubahan gaji pokok, tunjangan, dan status pembayaran tersimpan ke
          PostgreSQL.
        </DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="comp-base">Gaji Pokok (Rp)</Label>
          <Input
            id="comp-base"
            type="number"
            min={0}
            required
            className="tabular-nums"
            value={baseSalary}
            onChange={(e) => setBaseSalary(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="comp-fixed">Tunjangan Tetap (Rp)</Label>
          <Input
            id="comp-fixed"
            type="number"
            min={0}
            required
            className="tabular-nums"
            value={fixedAllowance}
            onChange={(e) => setFixedAllowance(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="comp-daily">Makan &amp; Transport / Hari (Rp)</Label>
          <Input
            id="comp-daily"
            type="number"
            min={0}
            required
            className="tabular-nums"
            value={dailyMealTransport}
            onChange={(e) => setDailyMealTransport(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Status Pembayaran</Label>
          <Select
            value={payrollStatus}
            onValueChange={(v) => {
              if (v !== null) setPayrollStatus(v as PayrollStatus)
            }}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue>{payrollStatus}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Draft">Draft</SelectItem>
              <SelectItem value="Terverifikasi">Terverifikasi</SelectItem>
              <SelectItem value="Dibayarkan">Dibayarkan</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Menyimpan...' : 'Simpan Komponen'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/* -------------------- Company Settings Modal -------------------- */

function CompanySettingsModalBody({
  state,
  onClose,
  onUpdateCompany,
}: {
  state: HrisState
  onClose: () => void
  onUpdateCompany: HrisModalsProps['onUpdateCompany']
}) {
  const [name, setName] = useState(state.company.name)
  const [address, setAddress] = useState(state.company.address)
  const [npwp, setNpwp] = useState(state.company.npwp)
  const [period, setPeriod] = useState(state.company.period)
  const [workDays, setWorkDays] = useState(String(state.company.workDays))
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      await onUpdateCompany({
        name: name.trim(),
        address: address.trim(),
        npwp: npwp.trim(),
        period: period.trim(),
        workDays: Math.max(1, Math.min(31, Number(workDays) || 22)),
      })
      onClose()
    } catch (err) {
      toast.error(getErrMsg(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Settings2 className="size-4 text-[#5B4CE6] dark:text-indigo-400" />
          Pengaturan Perusahaan &amp; Periode
        </DialogTitle>
        <DialogDescription>
          Data kop slip gaji dan standar hari kerja bulanan di tabel{' '}
          <code className="font-mono">company_settings</code>.
        </DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="co-name">Nama Perusahaan</Label>
          <Input
            id="co-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="co-addr">Alamat</Label>
          <Input
            id="co-addr"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="co-npwp">NPWP</Label>
          <Input
            id="co-npwp"
            required
            value={npwp}
            onChange={(e) => setNpwp(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="co-period">Periode Aktif</Label>
          <Input
            id="co-period"
            required
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="co-days">Hari Kerja Standar / Bulan</Label>
          <Input
            id="co-days"
            type="number"
            min={1}
            max={31}
            required
            className="tabular-nums"
            value={workDays}
            onChange={(e) => setWorkDays(e.target.value)}
          />
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/* -------------------- Payslip Modal -------------------- */

function PayslipModalBody({
  state,
  empId,
  onClose,
  onUpdatePayrollStatus,
  onPrintPayslip,
}: {
  state: HrisState
  empId: string
  onClose: () => void
  onUpdatePayrollStatus: HrisModalsProps['onUpdatePayrollStatus']
  onPrintPayslip: (empId: string) => void
}) {
  const { can } = useAuth()
  const canUpdateStatus = can('payroll:update_status')
  const emp = state.employees.find((e) => e.id === empId)
  if (!emp) return null
  const pay = computePayroll(state, emp)

  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Wallet className="size-4 text-[#5B4CE6] dark:text-indigo-400" />
          Slip Gaji Digital — {emp.name}
        </DialogTitle>
        <DialogDescription>
          Rincian otomatis dari PostgreSQL (Modul 1 Absensi &amp; Modul 2
          Penggajian).
        </DialogDescription>
      </DialogHeader>

      <PayslipDocument pay={pay} company={state.company} />

      <DialogFooter className="sm:justify-between">
        <Button type="button" variant="outline" onClick={onClose}>
          Tutup
        </Button>
        <div className="flex flex-wrap gap-2">
          {canUpdateStatus && emp.payrollStatus !== 'Draft' && (
            <Button
              type="button"
              variant="outline"
              onClick={() => void onUpdatePayrollStatus(emp.id, 'Draft')}
            >
              Kembalikan ke Draft
            </Button>
          )}
          {canUpdateStatus && emp.payrollStatus !== 'Dibayarkan' && (
            <Button
              type="button"
              variant="outline"
              className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
              onClick={() => void onUpdatePayrollStatus(emp.id, 'Dibayarkan')}
            >
              <CheckCircle2 className="size-4" />
              Tandai Dibayarkan
            </Button>
          )}
          <Button
            type="button"
            className="bg-[#141524] text-white hover:bg-[#1e2038] dark:bg-indigo-600 dark:hover:bg-indigo-500"
            onClick={() => onPrintPayslip(emp.id)}
          >
            <Printer className="size-4" />
            Cetak / PDF
          </Button>
        </div>
      </DialogFooter>
    </div>
  )
}

/* -------------------- Master Modal Switcher -------------------- */

export function HrisModals({
  state,
  modal,
  onClose,
  onOpenModal,
  onUpdateCompany,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  onUpdateAttendance,
  onAddLeaveRequest,
  onUpdateLeaveRequest,
  onDeleteLeaveRequest,
  onUpdateCompensation,
  onUpdatePayrollStatus,
  onPrintPayslip,
}: HrisModalsProps) {
  const isWide = modal?.type === 'payslip' || modal?.type === 'employee-360'

  return (
    <Dialog
      open={modal !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent
        className={
          isWide
            ? 'max-h-[90vh] overflow-y-auto p-6 sm:max-w-2xl'
            : 'max-h-[90vh] overflow-y-auto p-6 sm:max-w-lg'
        }
      >
        {modal?.type === 'add-employee' && (
          <AddEmployeeModalBody onClose={onClose} onAddEmployee={onAddEmployee} />
        )}
        {modal?.type === 'edit-employee' && (
          <EditEmployeeModalBody
            key={modal.empId}
            state={state}
            empId={modal.empId}
            onClose={onClose}
            onUpdateEmployee={onUpdateEmployee}
          />
        )}
        {modal?.type === 'delete-employee' && (
          <DeleteEmployeeModalBody
            key={modal.empId}
            state={state}
            empId={modal.empId}
            onClose={onClose}
            onDeleteEmployee={onDeleteEmployee}
          />
        )}
        {modal?.type === 'employee-360' && (
          <Employee360ModalBody
            key={modal.empId}
            state={state}
            empId={modal.empId}
            onClose={onClose}
            onOpenModal={onOpenModal}
          />
        )}
        {modal?.type === 'edit-attendance' && (
          <EditAttendanceModalBody
            key={modal.empId}
            state={state}
            empId={modal.empId}
            onClose={onClose}
            onUpdateAttendance={onUpdateAttendance}
          />
        )}
        {modal?.type === 'leave-request' && (
          <LeaveRequestModalBody
            state={state}
            onClose={onClose}
            onAddLeaveRequest={onAddLeaveRequest}
            onUpdateLeaveRequest={onUpdateLeaveRequest}
          />
        )}
        {modal?.type === 'edit-leave-request' && (
          <LeaveRequestModalBody
            key={modal.reqId}
            state={state}
            editingReqId={modal.reqId}
            onClose={onClose}
            onAddLeaveRequest={onAddLeaveRequest}
            onUpdateLeaveRequest={onUpdateLeaveRequest}
          />
        )}
        {modal?.type === 'delete-leave-request' && (
          <DeleteLeaveModalBody
            key={modal.reqId}
            state={state}
            reqId={modal.reqId}
            onClose={onClose}
            onDeleteLeaveRequest={onDeleteLeaveRequest}
          />
        )}
        {modal?.type === 'edit-compensation' && (
          <EditCompensationModalBody
            key={modal.empId}
            state={state}
            empId={modal.empId}
            onClose={onClose}
            onUpdateCompensation={onUpdateCompensation}
          />
        )}
        {modal?.type === 'company-settings' && (
          <CompanySettingsModalBody
            state={state}
            onClose={onClose}
            onUpdateCompany={onUpdateCompany}
          />
        )}
        {modal?.type === 'payslip' && (
          <PayslipModalBody
            key={modal.empId}
            state={state}
            empId={modal.empId}
            onClose={onClose}
            onUpdatePayrollStatus={onUpdatePayrollStatus}
            onPrintPayslip={onPrintPayslip}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
