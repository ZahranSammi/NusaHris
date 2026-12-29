import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, Calendar, Database, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { LoginView } from '@/components/auth/LoginView'
import { TopNav } from '@/components/layout/TopNav'
import { HrisModals, PayslipDocument } from '@/components/modals/HrisModals'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Toaster } from '@/components/ui/sonner'
import { AttendanceView } from '@/components/views/AttendanceView'
import { DashboardView } from '@/components/views/DashboardView'
import { EmployeesView } from '@/components/views/EmployeesView'
import { PayrollView } from '@/components/views/PayrollView'
import { UsersAuditView } from '@/components/views/UsersAuditView'
import { useAuth } from '@/context/AuthContext'
import { useHrisStore } from '@/hooks/useHrisStore'
import { computePayroll } from '@/lib/hrisCalculations'
import type { ActiveModal, DepartmentName, ViewId } from '@/types/hris'

const THEME_STORAGE_KEY = 'nusahris_react_theme_v1'

const VIEW_META: Record<ViewId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard Eksekutif',
    subtitle:
      'Ringkasan real-time PostgreSQL sesuai role & scope akses akun Anda',
  },
  employees: {
    title: 'Master Data Karyawan',
    subtitle:
      'Data karyawan terpusat (CRUD khusus HR Admin, read-only untuk Finance)',
  },
  attendance: {
    title: 'Modul 1 — Absensi, Jam Kerja & Cuti',
    subtitle:
      'Terminal Clock-In/Out pribadi, rekap kehadiran, serta pengajuan & approval cuti/lembur',
  },
  payroll: {
    title: 'Modul 2 — Penggajian (Payroll)',
    subtitle:
      'Kalkulasi otomatis Take-Home Pay, komponen gaji (khusus Finance), ekspor CSV, dan slip gaji PDF',
  },
  users: {
    title: 'Manajemen User, Role & Audit Log',
    subtitle:
      'Kelola akun login 3 role (HR Admin, Finance, Employee), tautan NIP, dan riwayat aktivitas',
  },
}

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // ignore storage errors
  }
  return 'light'
}

export default function App() {
  const { user, isAuthLoading, can, logout, recheckAuth } = useAuth()
  const handleUnauthorized = useCallback(() => {
    void recheckAuth()
  }, [recheckAuth])

  const store = useHrisStore(user?.id ?? null, handleUnauthorized)
  const { state, isLoading, isDbConnected, dbError } = store

  const [currentView, setCurrentView] = useState<ViewId>('dashboard')
  const [deptFilter, setDeptFilter] = useState<DepartmentName | 'ALL'>('ALL')
  const [globalSearch, setGlobalSearch] = useState('')
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme)
  const [modal, setModal] = useState<ActiveModal>(null)
  const [printEmpId, setPrintEmpId] = useState<string | null>(null)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // ignore storage errors
    }
  }, [theme])

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }, [])

  const handleSelectView = useCallback(
    (view: ViewId) => {
      if (view === 'users' && !can('users:manage')) return
      if (view === 'employees' && user?.dataScope === 'SELF') return
      setCurrentView(view)
    },
    [can, user?.dataScope],
  )

  const handleLogout = useCallback(async () => {
    await logout()
    setCurrentView('dashboard')
    setDeptFilter('ALL')
    setGlobalSearch('')
    setModal(null)
    setPrintEmpId(null)
  }, [logout])

  const handleGlobalSearchChange = useCallback(
    (query: string) => {
      setGlobalSearch(query)
      if (
        query.trim().length > 0 &&
        currentView === 'dashboard' &&
        user?.dataScope === 'ALL'
      ) {
        setCurrentView('employees')
      }
    },
    [currentView, user?.dataScope],
  )

  const handlePrimaryCta = useCallback(() => {
    if (currentView === 'dashboard' || currentView === 'employees') {
      if (can('employees:create')) {
        setModal({ type: 'add-employee' })
      } else if (can('payroll:process_all')) {
        void store
          .processAllPayroll(deptFilter)
          .catch((e) =>
            toast.error(e instanceof Error ? e.message : 'Gagal memproses gaji.'),
          )
      } else {
        setModal({ type: 'leave-request' })
      }
      return
    }
    if (currentView === 'attendance') {
      if (user?.roleCode !== 'HR_ADMIN' && !user?.empId) {
        toast.warning(
          'Akun Anda belum ditautkan ke NIP karyawan. Minta HR Admin menautkannya di menu User & Audit.',
        )
        return
      }
      setModal({ type: 'leave-request' })
      return
    }
    if (currentView === 'payroll' && can('payroll:process_all')) {
      void store
        .processAllPayroll(deptFilter)
        .catch((e) =>
          toast.error(e instanceof Error ? e.message : 'Gagal memproses gaji.'),
        )
    }
  }, [currentView, deptFilter, can, store])

  const handlePrintPayslip = useCallback((empId: string) => {
    setPrintEmpId(empId)
    window.setTimeout(() => {
      window.print()
    }, 60)
  }, [])

  const activePrintPayroll = useMemo(() => {
    const targetId =
      printEmpId ?? (modal?.type === 'payslip' ? modal.empId : null)
    if (!targetId) return null
    const emp = state.employees.find((e) => e.id === targetId)
    return emp ? computePayroll(state, emp) : null
  }, [modal, printEmpId, state])

  if (isAuthLoading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-2 text-muted-foreground">
          <Database className="size-6 animate-pulse text-[#5B4CE6]" />
          <span className="text-sm font-medium">Memeriksa sesi NusaHRIS...</span>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <>
        <LoginView theme={theme} onToggleTheme={handleToggleTheme} />
        <Toaster theme={theme} position="bottom-right" richColors />
      </>
    )
  }

  const effectiveView: ViewId =
    currentView === 'users' && !can('users:manage')
      ? 'dashboard'
      : currentView === 'employees' && user.dataScope === 'SELF'
        ? 'dashboard'
        : currentView

  const meta = VIEW_META[effectiveView]

  return (
    <>
      <div className="no-print min-h-screen w-full bg-background">
        <div className="flex min-h-screen w-full flex-col overflow-x-clip bg-background">
          <TopNav
            state={state}
            isDbConnected={isDbConnected}
            currentView={effectiveView}
            onSelectView={handleSelectView}
            deptFilter={deptFilter}
            onDeptFilterChange={setDeptFilter}
            globalSearch={globalSearch}
            onGlobalSearchChange={handleGlobalSearchChange}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onRefreshDb={() => void store.refresh(true)}
            onLogout={() => void handleLogout()}
            onPrimaryCta={handlePrimaryCta}
            onQuickAddEmployee={() => setModal({ type: 'add-employee' })}
            onDecideLeave={(id, ok) =>
              void store
                .decideLeaveRequest(id, ok)
                .catch((e) =>
                  toast.error(e instanceof Error ? e.message : 'Gagal.'),
                )
            }
            onOpenPayslip={(empId) => setModal({ type: 'payslip', empId })}
          />

          <div className="flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
            {!isLoading && !isDbConnected && (
              <Card className="mb-5 rounded-2xl border border-rose-200 bg-rose-50/80 py-4 shadow-none ring-0 dark:border-rose-500/35 dark:bg-rose-500/10">
                <CardContent className="flex flex-wrap items-start justify-between gap-4 px-5">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="mt-0.5 size-5 shrink-0 text-rose-600 dark:text-rose-400" />
                    <div className="space-y-1 text-xs text-rose-900 dark:text-rose-200">
                      <p className="text-sm font-bold">
                        Koneksi PostgreSQL bermasalah
                      </p>
                      <p>{dbError}</p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void store.refresh(true)}
                  >
                    <RefreshCw className="size-3.5" />
                    Coba Lagi
                  </Button>
                </CardContent>
              </Card>
            )}

            <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1
                  id="pageTitle"
                  className="text-[22px] font-bold tracking-tight text-foreground"
                >
                  {meta.title}
                </h1>
                <p id="pageSubtitle" className="mt-0.5 text-sm text-muted-foreground">
                  {meta.subtitle}
                </p>
              </div>

              <button
                type="button"
                disabled={!isDbConnected || !can('company:update')}
                onClick={() => setModal({ type: 'company-settings' })}
                title={
                  can('company:update')
                    ? 'Ubah pengaturan perusahaan & periode'
                    : 'Periode aktif perusahaan'
                }
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-2xs transition-colors enabled:hover:bg-muted disabled:cursor-default disabled:opacity-90"
              >
                <Calendar className="size-3.5 text-[#5B4CE6] dark:text-indigo-400" />
                <span>{state.company.period}</span>
              </button>
            </div>

            {isLoading ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border py-20 text-muted-foreground">
                <Database className="size-6 animate-pulse text-[#5B4CE6]" />
                <span className="text-sm font-medium">
                  Memuat data dari PostgreSQL ({state.database})...
                </span>
              </div>
            ) : (
              <main id="mainContent" tabIndex={-1} className="outline-none">
                {effectiveView === 'dashboard' && (
                  <DashboardView
                    state={state}
                    isDbConnected={isDbConnected}
                    deptFilter={deptFilter}
                    onNavigate={handleSelectView}
                    onOpenAddEmployee={() => setModal({ type: 'add-employee' })}
                    onDecideLeave={(id, ok) =>
                      void store
                        .decideLeaveRequest(id, ok)
                        .catch((e) =>
                          toast.error(e instanceof Error ? e.message : 'Gagal.'),
                        )
                    }
                    onOpenPayslip={(empId) => setModal({ type: 'payslip', empId })}
                  />
                )}

                {effectiveView === 'employees' && (
                  <EmployeesView
                    state={state}
                    deptFilter={deptFilter}
                    searchQuery={globalSearch}
                    onSearchChange={setGlobalSearch}
                    onOpenAddEmployee={() => setModal({ type: 'add-employee' })}
                    onOpenEditEmployee={(empId) =>
                      setModal({ type: 'edit-employee', empId })
                    }
                    onOpenDeleteEmployee={(empId) =>
                      setModal({ type: 'delete-employee', empId })
                    }
                    onOpenEmployee360={(empId) =>
                      setModal({ type: 'employee-360', empId })
                    }
                  />
                )}

                {effectiveView === 'attendance' && (
                  <AttendanceView
                    state={state}
                    deptFilter={deptFilter}
                    onSimulateClock={(id) =>
                      void store
                        .simulateClock(id)
                        .catch((e) =>
                          toast.error(e instanceof Error ? e.message : 'Gagal.'),
                        )
                    }
                    onResetAttendance={(id) =>
                      void store
                        .resetAttendance(id)
                        .catch((e) =>
                          toast.error(e instanceof Error ? e.message : 'Gagal.'),
                        )
                    }
                    onOpenLeaveModal={() => setModal({ type: 'leave-request' })}
                    onOpenEditLeave={(reqId) =>
                      setModal({ type: 'edit-leave-request', reqId })
                    }
                    onOpenDeleteLeave={(reqId) =>
                      setModal({ type: 'delete-leave-request', reqId })
                    }
                    onOpenEditAttendance={(empId) =>
                      setModal({ type: 'edit-attendance', empId })
                    }
                    onDecideLeave={(id, ok) =>
                      void store
                        .decideLeaveRequest(id, ok)
                        .catch((e) =>
                          toast.error(e instanceof Error ? e.message : 'Gagal.'),
                        )
                    }
                  />
                )}

                {effectiveView === 'payroll' && (
                  <PayrollView
                    state={state}
                    deptFilter={deptFilter}
                    onOpenPayslip={(empId) => setModal({ type: 'payslip', empId })}
                    onOpenEditCompensation={(empId) =>
                      setModal({ type: 'edit-compensation', empId })
                    }
                    onProcessAllPayroll={() =>
                      void store
                        .processAllPayroll(deptFilter)
                        .catch((e) =>
                          toast.error(e instanceof Error ? e.message : 'Gagal.'),
                        )
                    }
                  />
                )}

                {effectiveView === 'users' && (
                  <UsersAuditView employees={state.employees} />
                )}
              </main>
            )}
          </div>
        </div>
      </div>

      <HrisModals
        state={state}
        modal={modal}
        onClose={() => setModal(null)}
        onOpenModal={setModal}
        onUpdateCompany={store.updateCompany}
        onAddEmployee={store.addEmployee}
        onUpdateEmployee={store.updateEmployee}
        onDeleteEmployee={store.deleteEmployee}
        onUpdateAttendance={store.updateAttendance}
        onAddLeaveRequest={store.addLeaveRequest}
        onUpdateLeaveRequest={store.updateLeaveRequest}
        onDeleteLeaveRequest={store.deleteLeaveRequest}
        onUpdateCompensation={store.updateCompensation}
        onUpdatePayrollStatus={store.updatePayrollStatus}
        onPrintPayslip={handlePrintPayslip}
      />

      <div id="printablePayslip" className="printable-only">
        {activePrintPayroll && (
          <PayslipDocument pay={activePrintPayroll} company={state.company} />
        )}
      </div>

      <Toaster theme={theme} position="bottom-right" richColors />
    </>
  )
}
