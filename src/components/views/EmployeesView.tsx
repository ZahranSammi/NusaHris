import { useMemo, useState } from 'react'
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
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
  computeDisciplineScore,
  formatIDR,
  getAttendanceRecord,
  getInitials,
} from '@/lib/hrisCalculations'
import type { DepartmentName, HrisState, PayrollStatus } from '@/types/hris'

export interface EmployeesViewProps {
  state: HrisState
  deptFilter: DepartmentName | 'ALL'
  searchQuery: string
  onSearchChange: (q: string) => void
  onOpenAddEmployee: () => void
  onOpenEditEmployee: (empId: string) => void
  onOpenDeleteEmployee: (empId: string) => void
  onOpenEmployee360: (empId: string) => void
}

type StatusFilter = 'ALL' | 'Tetap' | 'Kontrak'

const STATUS_LABELS: Record<StatusFilter, string> = {
  ALL: 'Semua Status Kerja',
  Tetap: 'Tetap (PKWTT)',
  Kontrak: 'Kontrak (PKWT)',
}

function payrollBadgeClass(status: PayrollStatus): string {
  if (status === 'Dibayarkan') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
  }
  if (status === 'Terverifikasi') {
    return 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300'
  }
  return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
}

export function EmployeesView({
  state,
  deptFilter,
  searchQuery,
  onSearchChange,
  onOpenAddEmployee,
  onOpenEditEmployee,
  onOpenDeleteEmployee,
  onOpenEmployee360,
}: EmployeesViewProps) {
  const { can } = useAuth()
  const canCreate = can('employees:create')
  const canUpdate = can('employees:update')
  const canDelete = can('employees:delete')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [pageSize, setPageSize] = useState(20)
  const filterKey = `${deptFilter}|${statusFilter}|${searchQuery.trim().toLowerCase()}`
  const [pageState, setPageState] = useState<{ key: string; page: number }>({
    key: filterKey,
    page: 1,
  })
  const page = pageState.key === filterKey ? pageState.page : 1
  const setPage = (next: number) => setPageState({ key: filterKey, page: next })
  const workDays = state.company.workDays || 22

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return state.employees.filter((emp) => {
      if (deptFilter !== 'ALL' && emp.department !== deptFilter) return false
      if (statusFilter !== 'ALL' && !emp.status.includes(statusFilter)) {
        return false
      }
      if (!q) return true
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.id.toLowerCase().includes(q) ||
        emp.role.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q)
      )
    })
  }, [state.employees, deptFilter, statusFilter, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pagedEmployees = useMemo(
    () =>
      filteredEmployees.slice(
        (safePage - 1) * pageSize,
        safePage * pageSize,
      ),
    [filteredEmployees, safePage, pageSize],
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[250px] sm:w-[280px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="empSearchInput"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari nama, NIP, email, jabatan..."
              aria-label="Cari karyawan"
              className="h-9 rounded-[10px] border-border bg-background pl-8.5 text-[13px]"
            />
          </div>

          <Select
            value={statusFilter}
            items={STATUS_LABELS}
            onValueChange={(v) => {
              if (v !== null) setStatusFilter(v as StatusFilter)
            }}
          >
            <SelectTrigger
              aria-label="Filter status karyawan"
              className="h-9 min-w-[185px] rounded-[10px] border-border bg-background px-3 text-[13px] font-medium"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start" alignItemWithTrigger={false}>
              <SelectItem value="ALL">Semua Status Kerja</SelectItem>
              <SelectItem value="Tetap">Tetap (PKWTT)</SelectItem>
              <SelectItem value="Kontrak">Kontrak (PKWT)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {canCreate && (
          <Button
            type="button"
            onClick={onOpenAddEmployee}
            className="h-9 gap-1.5 rounded-[10px] bg-[#5B4CE6] px-3.5 text-[13px] font-semibold text-white hover:bg-[#4A3BD6]"
          >
            <Plus className="size-4" />
            <span>Tambah Karyawan</span>
          </Button>
        )}
      </div>

      <Card className="flex flex-col gap-4 rounded-[18px] border border-border/85 py-5 ring-0 shadow-none">
        <CardHeader className="px-5.5">
          <CardTitle className="text-[15.5px] font-bold tracking-tight text-foreground">
            Direktori Master SDM ({filteredEmployees.length.toLocaleString('id-ID')} Karyawan)
          </CardTitle>
          <p className="mt-0.5 text-[12px] text-muted-foreground">
            CRUD penuh tersimpan langsung ke tabel <code className="font-mono">employees</code> di PostgreSQL ({state.database})
          </p>
        </CardHeader>

        <CardContent className="px-5.5">
          <div className="overflow-hidden rounded-xl border border-border/80">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    NIP
                  </TableHead>
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Karyawan &amp; Jabatan
                  </TableHead>
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Departemen
                  </TableHead>
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Status
                  </TableHead>
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Gaji Pokok
                  </TableHead>
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Absensi &amp; Lembur
                  </TableHead>
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Gaji
                  </TableHead>
                  <TableHead className="px-3 text-right text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Aksi CRUD
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEmployees.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="py-12 text-center text-sm text-muted-foreground"
                    >
                      <div className="flex flex-col items-center gap-3">
                        <span>
                          {state.employees.length === 0
                            ? 'Belum ada data karyawan di database PostgreSQL.'
                            : 'Tidak ada karyawan yang sesuai filter pencarian.'}
                        </span>
                        {state.employees.length === 0 && canCreate && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={onOpenAddEmployee}
                          >
                            <Plus className="size-3.5" />
                            Tambah Karyawan Pertama
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  pagedEmployees.map((emp) => {
                    const att = getAttendanceRecord(state, emp.id)
                    const disc = computeDisciplineScore(att)
                    const isTetap = emp.status.includes('Tetap')
                    return (
                      <TableRow key={emp.id}>
                        <TableCell className="tabular-nums whitespace-nowrap px-3 font-mono text-[12px] text-muted-foreground">
                          {emp.id}
                        </TableCell>
                        <TableCell className="whitespace-normal px-3">
                          <div className="flex items-center gap-2.5">
                            <div
                              style={{
                                backgroundColor: emp.avatarTint.bg,
                                color: emp.avatarTint.text,
                              }}
                              aria-hidden="true"
                              className="flex size-8 shrink-0 items-center justify-center rounded-full text-[11.5px] font-bold"
                            >
                              {getInitials(emp.name)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-foreground">
                                {emp.name}
                              </div>
                              <div className="text-[11.5px] text-muted-foreground">
                                {emp.role}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="px-3 text-[12.5px] text-foreground">
                          {emp.department}
                        </TableCell>
                        <TableCell className="px-3">
                          <Badge
                            variant="outline"
                            className={
                              isTetap
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300'
                            }
                          >
                            {isTetap ? 'Tetap' : 'Kontrak'}
                          </Badge>
                        </TableCell>
                        <TableCell className="tabular-nums whitespace-nowrap px-3 font-mono text-[12.5px] font-medium text-foreground">
                          {formatIDR(emp.baseSalary)}
                        </TableCell>
                        <TableCell className="tabular-nums whitespace-nowrap px-3 text-[12px]">
                          <div className="font-mono font-medium text-foreground">
                            {att.present}/{workDays} hr • {att.overtimeHours} jam
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            Disiplin {disc}/100
                          </div>
                        </TableCell>
                        <TableCell className="px-3">
                          <Badge
                            variant="outline"
                            className={payrollBadgeClass(emp.payrollStatus)}
                          >
                            {emp.payrollStatus}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-sm"
                              title="Lihat Profil 360°"
                              aria-label={`Lihat profil ${emp.name}`}
                              onClick={() => onOpenEmployee360(emp.id)}
                            >
                              <Eye className="size-3.5" />
                            </Button>
                            {canUpdate && (
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                title="Edit Karyawan"
                                aria-label={`Edit ${emp.name}`}
                                onClick={() => onOpenEditEmployee(emp.id)}
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                            )}
                            {canDelete && (
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                title="Hapus Karyawan"
                                aria-label={`Hapus ${emp.name}`}
                                onClick={() => onOpenDeleteEmployee(emp.id)}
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
              totalItems={filteredEmployees.length}
              page={safePage}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
