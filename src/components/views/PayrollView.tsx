import { useMemo, useState } from 'react'
import {
  Banknote,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  MinusCircle,
  Pencil,
  Timer,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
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
import { useAuth } from '@/context/AuthContext'
import {
  computePayroll,
  exportPayrollCSV,
  formatIDR,
} from '@/lib/hrisCalculations'
import type { DepartmentName, HrisState, PayrollStatus } from '@/types/hris'

export interface PayrollViewProps {
  state: HrisState
  deptFilter: DepartmentName | 'ALL'
  onOpenPayslip: (empId: string) => void
  onOpenEditCompensation: (empId: string) => void
  onProcessAllPayroll: () => void
}

function getPayrollBadgeClass(status: PayrollStatus): string {
  if (status === 'Dibayarkan') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
  }
  if (status === 'Terverifikasi') {
    return 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300'
  }
  return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
}

export function PayrollView({
  state,
  deptFilter,
  onOpenPayslip,
  onOpenEditCompensation,
  onProcessAllPayroll,
}: PayrollViewProps) {
  const { user, can } = useAuth()
  const canEditComp = can('payroll:update_comp')
  const canProcessAll = can('payroll:process_all')
  const canExportCsv = can('payroll:export_csv')
  const canPrintAll = user?.roleCode === 'FINANCE'
  const [statusFilter, setStatusFilter] = useState<PayrollStatus | 'ALL'>('ALL')
  const [pageSize, setPageSize] = useState(20)
  const filterKey = `${deptFilter}|${statusFilter}`
  const [pageState, setPageState] = useState<{ key: string; page: number }>({
    key: filterKey,
    page: 1,
  })
  const page = pageState.key === filterKey ? pageState.page : 1
  const setPage = (next: number) => setPageState({ key: filterKey, page: next })

  const allFiltered = useMemo(() => {
    return state.employees
      .filter((e) => deptFilter === 'ALL' || e.department === deptFilter)
      .map((emp) => computePayroll(state, emp))
  }, [state, deptFilter])

  const rows = useMemo(
    () =>
      allFiltered.filter(
        (r) => statusFilter === 'ALL' || r.emp.payrollStatus === statusFilter,
      ),
    [allFiltered, statusFilter],
  )

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pagedRows = useMemo(
    () => rows.slice((safePage - 1) * pageSize, safePage * pageSize),
    [rows, safePage, pageSize],
  )

  const sumGross = useMemo(
    () => allFiltered.reduce((sum, r) => sum + r.grossIncome, 0),
    [allFiltered],
  )
  const sumOvertimePay = useMemo(
    () => allFiltered.reduce((sum, r) => sum + r.overtimePay, 0),
    [allFiltered],
  )
  const sumOvertimeHours = useMemo(
    () => allFiltered.reduce((sum, r) => sum + r.att.overtimeHours, 0),
    [allFiltered],
  )
  const sumDeduct = useMemo(
    () => allFiltered.reduce((sum, r) => sum + r.totalDeductions, 0),
    [allFiltered],
  )
  const sumNet = useMemo(
    () => allFiltered.reduce((sum, r) => sum + r.netPay, 0),
    [allFiltered],
  )
  const paidCount = useMemo(
    () => allFiltered.filter((r) => r.emp.payrollStatus === 'Dibayarkan').length,
    [allFiltered],
  )

  const statusFilterLabel =
    statusFilter === 'ALL'
      ? `Semua Status Slip (${allFiltered.length.toLocaleString('id-ID')})`
      : `${statusFilter} (${rows.length.toLocaleString('id-ID')})`

  const handleExportCSV = () => {
    if (rows.length === 0) {
      toast.info('Belum ada data penggajian untuk diekspor.')
      return
    }
    exportPayrollCSV(rows, state.company.period)
    toast.success('File CSV Rekap Penggajian berhasil diunduh.')
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="gap-1.5 rounded-2xl px-5 py-4 shadow-none ring-1 ring-border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Total Penghasilan Bruto
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-[#EFEFFD] text-[#5B4CE6] dark:bg-indigo-500/20 dark:text-indigo-300">
              <Wallet className="size-4" />
            </span>
          </div>
          <div className="text-xl font-bold tracking-tight whitespace-nowrap tabular-nums text-foreground">
            {formatIDR(sumGross)}
          </div>
          <div className="text-xs text-muted-foreground">
            Gaji pokok + tunjangan + lembur
          </div>
        </Card>

        <Card className="gap-1.5 rounded-2xl px-5 py-4 shadow-none ring-1 ring-border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Total Upah Lembur (Modul 1)
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
              <Timer className="size-4" />
            </span>
          </div>
          <div className="text-xl font-bold tracking-tight whitespace-nowrap tabular-nums text-foreground">
            {formatIDR(sumOvertimePay)}
          </div>
          <div className="text-xs text-muted-foreground">
            Sinkron otomatis dari {sumOvertimeHours.toLocaleString('id-ID')} jam lembur Absensi
          </div>
        </Card>

        <Card className="gap-1.5 rounded-2xl px-5 py-4 shadow-none ring-1 ring-border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Total Potongan Wajib &amp; Absensi
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
              <MinusCircle className="size-4" />
            </span>
          </div>
          <div className="text-xl font-bold tracking-tight whitespace-nowrap tabular-nums text-foreground">
            {formatIDR(sumDeduct)}
          </div>
          <div className="text-xs text-muted-foreground">
            BPJS Kes (1%), JHT/JP (3%), PPh 21, Alpha
          </div>
        </Card>

        <Card className="gap-1.5 rounded-2xl px-5 py-4 shadow-none ring-1 ring-border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Total Take-Home Pay (Bersih)
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <Banknote className="size-4" />
            </span>
          </div>
          <div className="text-xl font-bold tracking-tight whitespace-nowrap tabular-nums text-foreground">
            {formatIDR(sumNet)}
          </div>
          <div className="text-xs text-muted-foreground">
            {paidCount.toLocaleString('id-ID')}/{allFiltered.length.toLocaleString('id-ID')} slip telah dibayarkan
          </div>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            if (v !== null) setStatusFilter(v as PayrollStatus | 'ALL')
          }}
        >
          <SelectTrigger
            className="min-w-[205px] text-xs"
            aria-label="Filter status pembayaran gaji"
          >
            <SelectValue>{statusFilterLabel}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">
              Semua Status Slip ({allFiltered.length.toLocaleString('id-ID')})
            </SelectItem>
            <SelectItem value="Draft">Draft</SelectItem>
            <SelectItem value="Terverifikasi">Terverifikasi</SelectItem>
            <SelectItem value="Dibayarkan">Dibayarkan</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex flex-wrap items-center gap-2">
          {canExportCsv && (
            <Button variant="outline" size="sm" onClick={handleExportCSV}>
              <Download className="size-3.5" />
              Export Rekap CSV
            </Button>
          )}
          {canProcessAll && (
            <Button
              size="sm"
              disabled={allFiltered.length === 0}
              onClick={onProcessAllPayroll}
            >
              <CheckCircle2 className="size-3.5" />
              Proses &amp; Bayarkan Semua
            </Button>
          )}
        </div>
      </div>

      <Card className="gap-0 rounded-2xl py-0 shadow-none ring-1 ring-border">
        <CardHeader className="border-b border-border/80 px-5 py-4">
          <CardTitle className="text-[15px] font-bold">
            Daftar Perhitungan Gaji Bulanan — Periode {state.company.period}
          </CardTitle>
          <CardDescription className="text-xs">
            Tunjangan makan/transport, upah lembur, dan potongan absensi dihitung
            otomatis dari <span className="font-semibold text-foreground">Modul 1 (Absensi &amp; Cuti)</span>. Edit
            komponen gaji atau cetak Slip Gaji PDF resmi.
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
                  Pokok + Tetap
                </TableHead>
                <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                  Makan &amp; Transp.
                </TableHead>
                <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                  Lembur (M1)
                </TableHead>
                <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                  Potongan
                </TableHead>
                <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                  Take-Home Pay
                </TableHead>
                <TableHead className="px-3 text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                  Status
                </TableHead>
                <TableHead className="px-4 text-right text-[11px] font-bold tracking-wider uppercase text-muted-foreground">
                  Aksi
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="py-10 text-center text-sm text-muted-foreground"
                  >
                    {allFiltered.length === 0
                      ? 'Belum ada data karyawan untuk dihitung penggajiannya.'
                      : 'Tidak ada slip gaji yang sesuai filter status.'}
                  </TableCell>
                </TableRow>
              ) : (
                pagedRows.map((r) => (
                  <TableRow key={r.emp.id}>
                    <TableCell className="max-w-[220px] whitespace-normal px-4 py-3">
                      <div className="font-semibold text-foreground">
                        {r.emp.name}
                      </div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {r.emp.id} • {r.emp.department}
                      </div>
                    </TableCell>
                    <TableCell className="px-3 py-3 whitespace-nowrap">
                      <div className="font-mono text-[12.5px] tabular-nums text-foreground">
                        {formatIDR(r.baseSalary + r.fixedAllowance)}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Pokok {formatIDR(r.baseSalary)}
                      </div>
                    </TableCell>
                    <TableCell className="px-3 py-3 whitespace-nowrap">
                      <div className="font-mono text-[12.5px] tabular-nums text-foreground">
                        {formatIDR(r.mealTransport)}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Hadir {r.att.present}/{state.company.workDays} hr
                      </div>
                    </TableCell>
                    <TableCell className="px-3 py-3 whitespace-nowrap">
                      <div className="font-mono text-[12.5px] tabular-nums text-foreground">
                        {formatIDR(r.overtimePay)}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {r.att.overtimeHours} jam
                      </div>
                    </TableCell>
                    <TableCell className="px-3 py-3 whitespace-nowrap">
                      <div className="font-mono text-[12.5px] tabular-nums text-rose-600 dark:text-rose-400">
                        -{formatIDR(r.totalDeductions)}
                      </div>
                      {r.attendanceDeduction > 0 && (
                        <div className="text-[11px] text-rose-500/90">
                          Absen -{formatIDR(r.attendanceDeduction)}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="px-3 py-3 font-mono text-[13px] font-bold whitespace-nowrap tabular-nums text-foreground">
                      {formatIDR(r.netPay)}
                    </TableCell>
                    <TableCell className="px-3 py-3">
                      <Badge
                        variant="outline"
                        className={getPayrollBadgeClass(r.emp.payrollStatus)}
                      >
                        {r.emp.payrollStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        {canEditComp && (
                          <Button
                            variant="outline"
                            size="icon-sm"
                            title="Edit Komponen Gaji"
                            aria-label={`Edit gaji ${r.emp.name}`}
                            onClick={() => onOpenEditCompensation(r.emp.id)}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                        )}
                        {(canPrintAll || user?.empId === r.emp.id) && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onOpenPayslip(r.emp.id)}
                            className="text-xs"
                          >
                            <FileSpreadsheet className="size-3.5" />
                            Slip
                          </Button>
                        )}
                        {!canEditComp &&
                          !canPrintAll &&
                          user?.empId !== r.emp.id && (
                            <span className="text-xs text-muted-foreground">Ringkasan</span>
                          )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <TablePagination
            totalItems={rows.length}
            page={safePage}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </CardContent>
      </Card>
    </div>
  )
}
