import { useMemo, useState } from 'react'
import {
  Bell,
  Clock,
  Database,
  Layers,
  LayoutDashboard,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  Users,
  Wallet,
} from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/context/AuthContext'
import { computePayroll, formatIDR, getInitials } from '@/lib/hrisCalculations'
import { DEPARTMENTS } from '@/types/hris'
import type { DepartmentName, HrisState, ViewId } from '@/types/hris'

export interface TopNavProps {
  state: HrisState
  isDbConnected: boolean
  currentView: ViewId
  onSelectView: (v: ViewId) => void
  deptFilter: DepartmentName | 'ALL'
  onDeptFilterChange: (d: DepartmentName | 'ALL') => void
  globalSearch: string
  onGlobalSearchChange: (q: string) => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  onRefreshDb: () => void
  onLogout: () => void
  onPrimaryCta: () => void
  onQuickAddEmployee: () => void
  onDecideLeave: (reqId: string, approved: boolean) => void
  onOpenPayslip: (empId: string) => void
}

interface PendingNotification {
  key: string
  type: 'leave' | 'payroll'
  moduleLabel: string
  badgeStyle: string
  title: string
  detail: string
  id: string
}

export function TopNav({
  state,
  isDbConnected,
  currentView,
  onSelectView,
  deptFilter,
  onDeptFilterChange,
  globalSearch,
  onGlobalSearchChange,
  theme,
  onToggleTheme,
  onRefreshDb,
  onLogout,
  onPrimaryCta,
  onQuickAddEmployee,
  onDecideLeave,
  onOpenPayslip,
}: TopNavProps) {
  const { user, can } = useAuth()
  const [notifOpen, setNotifOpen] = useState(false)

  const canManageEmployees = can('employees:create')
  const canDecideLeave = can('leave:decide')
  const canManagePayroll = can('payroll:process_all')
  const canSeeAll = user?.dataScope === 'ALL'

  const deptLabels = useMemo<Record<DepartmentName | 'ALL', string>>(
    () => ({
      ALL: `${state.company.name} — Semua Dept`,
      'Warehouse & Logistics': 'Warehouse & Logistics',
      'Teknologi Informasi': 'Teknologi Informasi',
      'Human Resources & GA': 'Human Resources & GA',
      'Finance & Accounting': 'Finance & Accounting',
      'Sales & Operations': 'Sales & Operations',
    }),
    [state.company.name],
  )

  const MAX_VISIBLE_NOTIFS = 20

  const employeeById = useMemo(
    () => new Map(state.employees.map((e) => [e.id, e])),
    [state.employees],
  )

  const pendingLeaves = useMemo(
    () => state.leaveRequests.filter((r) => r.status === 'Menunggu'),
    [state.leaveRequests],
  )
  const pendingLeavesCount = pendingLeaves.length

  const canUpdatePayrollStatus = can('payroll:update_status')
  const draftPayrolls = useMemo(
    () =>
      canUpdatePayrollStatus
        ? state.employees.filter((e) => e.payrollStatus === 'Draft')
        : [],
    [state.employees, canUpdatePayrollStatus],
  )

  const totalNotifCount = pendingLeavesCount + draftPayrolls.length

  const notifications = useMemo<PendingNotification[]>(() => {
    const items: PendingNotification[] = []

    const leaveCap =
      draftPayrolls.length > 0
        ? Math.min(pendingLeaves.length, 10)
        : Math.min(pendingLeaves.length, MAX_VISIBLE_NOTIFS)

    for (const r of pendingLeaves.slice(0, leaveCap)) {
      const emp = employeeById.get(r.empId)
      items.push({
        key: `lv-${r.id}`,
        type: 'leave',
        moduleLabel: 'Absensi & Cuti',
        badgeStyle:
          'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
        title: `${emp ? emp.name : r.empId} — ${r.type}`,
        detail: `${r.dateRange} • ${r.reason}`,
        id: r.id,
      })
    }

    const remainingSlots = Math.max(0, MAX_VISIBLE_NOTIFS - items.length)
    for (const e of draftPayrolls.slice(0, remainingSlots)) {
      const pay = computePayroll(state, e)
      items.push({
        key: `pay-${e.id}`,
        type: 'payroll',
        moduleLabel: 'Penggajian',
        badgeStyle:
          'bg-[#F3F2FF] text-[#5B4CE6] border-[#DDD9FC] dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
        title: `Draft Slip Gaji — ${e.name}`,
        detail: `THP ${formatIDR(pay.netPay)} menunggu verifikasi`,
        id: e.id,
      })
    }

    return items
  }, [state, pendingLeaves, draftPayrolls, employeeById])

  const navItems = useMemo(() => {
    const list: {
      id: ViewId
      label: string
      icon: typeof LayoutDashboard
      count?: number
      isWarn?: boolean
    }[] = [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }]

    if (canSeeAll) {
      list.push({
        id: 'employees',
        label: 'Master SDM',
        icon: Users,
        count: state.employees.length,
      })
    }

    list.push({
      id: 'attendance',
      label: canSeeAll ? 'Absensi & Cuti' : 'Absensi Saya',
      icon: Clock,
      count: pendingLeavesCount,
      isWarn: true,
    })

    list.push({
      id: 'payroll',
      label: canSeeAll ? 'Penggajian' : 'Slip Gaji Saya',
      icon: Wallet,
    })

    if (can('users:manage')) {
      list.push({
        id: 'users',
        label: 'User & Audit',
        icon: ShieldCheck,
      })
    }

    return list
  }, [canSeeAll, can, state.employees.length, pendingLeavesCount])

  const primaryCtaLabel = useMemo(() => {
    if (currentView === 'employees' || currentView === 'dashboard') {
      if (canManageEmployees) return '+ Tambah Karyawan'
      if (canManagePayroll) return 'Proses Semua Gaji'
      return '+ Ajukan Cuti / Lembur'
    }
    if (currentView === 'attendance') return '+ Ajukan Cuti / Lembur'
    if (currentView === 'payroll') {
      return canManagePayroll ? 'Proses Semua Gaji' : null
    }
    return null
  }, [currentView, canManageEmployees, canManagePayroll])

  return (
    <header className="sticky top-0 z-30 bg-background">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/75 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => onSelectView('dashboard')}
            className="flex shrink-0 items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-7 items-center justify-center rounded-lg bg-[#141524] text-white shadow-xs dark:bg-indigo-600">
              <Layers className="size-4" />
            </span>
            <span className="text-[16px] font-bold tracking-tight text-foreground">
              NusaHRIS
            </span>
          </button>

          <Separator
            orientation="vertical"
            className="hidden h-5 bg-border/80 sm:block"
          />

          {canSeeAll ? (
            <Select
              value={deptFilter}
              items={deptLabels}
              onValueChange={(v) => {
                if (v !== null) onDeptFilterChange(v as DepartmentName | 'ALL')
              }}
            >
              <SelectTrigger
                id="globalDeptFilter"
                aria-label="Filter Departemen"
                className="h-9 min-w-[240px] sm:min-w-[285px] rounded-[10px] border-border bg-muted/55 px-3 text-[13px] font-medium text-foreground hover:bg-muted"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start" alignItemWithTrigger={false}>
                <SelectItem value="ALL">{deptLabels.ALL}</SelectItem>
                {DEPARTMENTS.map((dept) => (
                  <SelectItem key={dept} value={dept}>
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <span className="text-[13px] font-semibold text-muted-foreground">
              {state.company.name}
            </span>
          )}

          {canManageEmployees && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onQuickAddEmployee}
              disabled={!isDbConnected}
              className="hidden h-9 gap-1.5 rounded-[10px] px-2.5 text-[12.5px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground xl:inline-flex"
            >
              <Plus className="size-3.5" />
              <span>Tambah Karyawan</span>
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {canSeeAll && (
            <div className="relative w-44 sm:w-52">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={globalSearch}
                onChange={(e) => onGlobalSearchChange(e.target.value)}
                placeholder="Cari karyawan, NIP..."
                aria-label="Pencarian global"
                className="h-9 rounded-[10px] border-border bg-muted/55 pl-8 text-[12.5px] focus-visible:bg-background"
              />
            </div>
          )}

          <Badge
            variant="outline"
            className={`hidden h-8 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-semibold lg:inline-flex ${
              isDbConnected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
            }`}
          >
            <Database className="size-3.5" />
            <span>
              {isDbConnected ? `PostgreSQL (${state.database})` : 'DB Terputus'}
            </span>
          </Badge>

          <Popover open={notifOpen} onOpenChange={setNotifOpen}>
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Notifikasi HR"
                  className="relative size-9 rounded-full border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                />
              }
            >
              <Bell className="size-4" />
              {totalNotifCount > 0 && (
                <span className="tabular-nums absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-background bg-[#6D5EF5] px-1 text-[10px] font-bold leading-none text-white">
                  {totalNotifCount > 99 ? '99+' : totalNotifCount}
                </span>
              )}
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={8}
              className="w-[350px] max-w-[calc(100vw-24px)] gap-0 overflow-hidden rounded-2xl border border-border p-0 shadow-xl"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border/80 px-4 py-3">
                <div>
                  <div className="text-[13.5px] font-bold text-foreground">
                    Notifikasi
                  </div>
                  <div className="text-[11.5px] text-muted-foreground">
                    {totalNotifCount.toLocaleString('id-ID')} item sesuai akses {user?.roleLabel}
                  </div>
                </div>
                <Badge className="tabular-nums border-[#DDD9FC] bg-[#F3F2FF] text-[#5B4CE6] dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                  {totalNotifCount.toLocaleString('id-ID')}
                </Badge>
              </div>
              <div className="max-h-[340px] divide-y divide-border/70 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="px-4 py-7 text-center text-[12.5px] text-muted-foreground">
                    Tidak ada notifikasi menunggu.
                  </div>
                ) : (
                  notifications.map((item) => (
                    <div
                      key={item.key}
                      className="flex flex-col gap-1.5 px-4 py-3 hover:bg-muted/40"
                    >
                      <Badge
                        variant="outline"
                        className={`w-fit text-[11px] font-semibold ${item.badgeStyle}`}
                      >
                        {item.moduleLabel}
                      </Badge>
                      <div className="text-[12.5px] font-semibold text-foreground">
                        {item.title}
                      </div>
                      <div className="text-[11.5px] text-muted-foreground">
                        {item.detail}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5">
                        {item.type === 'leave' && canDecideLeave && (
                          <>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => onDecideLeave(item.id, true)}
                              className="h-7 rounded-lg border-emerald-200 bg-emerald-50 px-2.5 text-[11.5px] font-semibold text-emerald-700"
                            >
                              Setujui
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => onDecideLeave(item.id, false)}
                              className="h-7 rounded-lg border-rose-200 bg-rose-50 px-2.5 text-[11.5px] font-semibold text-rose-700"
                            >
                              Tolak
                            </Button>
                          </>
                        )}
                        {item.type === 'payroll' && can('payroll:update_status') && (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() => {
                              setNotifOpen(false)
                              onOpenPayslip(item.id)
                            }}
                            className="h-7 rounded-lg px-2.5 text-[11.5px] font-semibold"
                          >
                            Verifikasi Slip
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
              {totalNotifCount > notifications.length && (
                <div className="border-t border-border/80 bg-muted/40 px-4 py-2.5 text-center text-[11.5px] text-muted-foreground">
                  Menampilkan {notifications.length} dari{' '}
                  <strong className="font-semibold text-foreground">
                    {totalNotifCount.toLocaleString('id-ID')}
                  </strong>{' '}
                  notifikasi ({pendingLeavesCount.toLocaleString('id-ID')} izin/lembur,{' '}
                  {draftPayrolls.length.toLocaleString('id-ID')} draft gaji).
                </div>
              )}
            </PopoverContent>
          </Popover>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onToggleTheme}
            aria-label="Ganti tema terang atau gelap"
            className="size-9 rounded-full border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {theme === 'dark' ? (
              <Sun className="size-4" />
            ) : (
              <Moon className="size-4" />
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onRefreshDb}
            title="Sync ulang dari PostgreSQL"
            aria-label="Sync ulang dari PostgreSQL"
            className="size-9 rounded-full border-border"
          >
            <RefreshCw className="size-3.5" />
          </Button>

          {user && (
            <div className="flex items-center gap-2.5 border-l border-border/80 pl-3">
              <Avatar className="size-8 after:border-[#D8D3FA] dark:after:border-indigo-500/35">
                <AvatarFallback className="bg-[#EFEFFD] text-[11.5px] font-bold text-[#5B4CE6] dark:bg-indigo-500/20 dark:text-indigo-300">
                  {getInitials(user.fullName)}
                </AvatarFallback>
              </Avatar>
              <div className="hidden flex-col leading-tight sm:flex">
                <span className="whitespace-nowrap text-[13px] font-bold text-foreground">
                  {user.fullName}
                </span>
                <span className="whitespace-nowrap text-[11px] font-medium text-[#5B4CE6] dark:text-indigo-300">
                  {user.roleLabel}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onLogout}
                title="Keluar dari sesi"
                className="h-8 gap-1 rounded-lg px-2.5 text-xs font-semibold"
              >
                <LogOut className="size-3.5" />
                <span className="hidden sm:inline">Keluar</span>
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Role-Aware Horizontal Pill Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/75 px-4 py-2.5 sm:px-6 lg:px-8">
        <nav
          role="tablist"
          aria-label="Navigasi Modul HRIS"
          className="flex flex-wrap items-center gap-1.5"
        >
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = currentView === item.id
            const showCount =
              typeof item.count === 'number' && (!item.isWarn || item.count > 0)

            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectView(item.id)}
                className={`inline-flex h-9 items-center gap-2 rounded-[10px] px-3 text-[13px] whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isActive
                    ? 'bg-[#EFEFFD] font-semibold text-[#5B4CE6] dark:bg-indigo-500/20 dark:text-indigo-300'
                    : 'font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                }`}
              >
                <Icon className="size-4 shrink-0" />
                <span>{item.label}</span>
                {showCount && (
                  <span
                    className={`tabular-nums inline-flex h-[19px] min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold ${
                      item.isWarn
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                        : isActive
                          ? 'bg-[#5B4CE6]/15 text-[#5B4CE6] dark:bg-indigo-400/25 dark:text-indigo-200'
                          : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {typeof item.count === 'number'
                      ? item.count.toLocaleString('id-ID')
                      : item.count}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        {primaryCtaLabel && (
          <Button
            type="button"
            onClick={onPrimaryCta}
            disabled={!isDbConnected}
            className="h-9 rounded-[10px] bg-[#141524] px-4 text-[13px] font-semibold text-white shadow-xs transition-all hover:-translate-y-px hover:bg-[#1e2038] dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            {primaryCtaLabel}
          </Button>
        )}
      </div>
    </header>
  )
}
