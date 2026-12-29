import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  ApiError,
  hrisApi,
  type AttendanceUpdatePayload,
  type CompensationUpdatePayload,
  type EmployeeCreatePayload,
  type EmployeeUpdatePayload,
  type LeaveRequestPayload,
} from '@/lib/api'
import type {
  CompanyInfo,
  DepartmentName,
  HrisState,
  PayrollStatus,
} from '@/types/hris'

const EMPTY_STATE: HrisState = {
  database: 'nusahris',
  company: {
    name: 'Perusahaan',
    address: '-',
    npwp: '-',
    period: 'Desember 2026',
    workDays: 22,
  },
  dailyAttendanceLoad: [],
  employees: [],
  attendance: [],
  leaveRequests: [],
}

export function useHrisStore(
  activeUserId: string | null,
  onUnauthorized?: () => void,
) {
  const [state, setState] = useState<HrisState>(EMPTY_STATE)
  const [isLoading, setIsLoading] = useState(false)
  const [isDbConnected, setIsDbConnected] = useState(true)
  const [dbError, setDbError] = useState<string | null>(null)

  const refresh = useCallback(
    async (showSuccessToast = false) => {
      if (!activeUserId) return
      try {
        const data = await hrisApi.bootstrap()
        setState(data)
        setIsDbConnected(true)
        setDbError(null)
        if (showSuccessToast) {
          toast.success(
            `Data terbaru disinkronkan dari PostgreSQL ("${data.database}").`,
          )
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onUnauthorized?.()
          return
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'Gagal terhubung ke API backend PostgreSQL.'
        setIsDbConnected(false)
        setDbError(msg)
        if (showSuccessToast) toast.error(msg)
      } finally {
        setIsLoading(false)
      }
    },
    [activeUserId, onUnauthorized],
  )

  useEffect(() => {
    if (!activeUserId) return
    let active = true
    hrisApi
      .bootstrap()
      .then((data) => {
        if (!active) return
        setState(data)
        setIsDbConnected(true)
        setDbError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        if (err instanceof ApiError && err.status === 401) {
          onUnauthorized?.()
          return
        }
        setIsDbConnected(false)
        setDbError(
          err instanceof Error ? err.message : 'Gagal memuat data PostgreSQL.',
        )
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [activeUserId, onUnauthorized])

  const updateCompany = useCallback(
    async (payload: CompanyInfo) => {
      await hrisApi.updateCompany(payload)
      await refresh(false)
      toast.success('Pengaturan perusahaan & periode berhasil diperbarui.')
    },
    [refresh],
  )

  const addEmployee = useCallback(
    async (payload: EmployeeCreatePayload) => {
      const res = await hrisApi.createEmployee(payload)
      await refresh(false)
      toast.success(
        `Karyawan ${res.employee.name} (${res.employee.id}) tersimpan ke PostgreSQL.`,
      )
    },
    [refresh],
  )

  const updateEmployee = useCallback(
    async (id: string, payload: EmployeeUpdatePayload) => {
      const emp = await hrisApi.updateEmployee(id, payload)
      await refresh(false)
      toast.success(`Data karyawan ${emp.name} (${emp.id}) berhasil diperbarui.`)
    },
    [refresh],
  )

  const deleteEmployee = useCallback(
    async (id: string) => {
      const res = await hrisApi.deleteEmployee(id)
      await refresh(false)
      toast.success(
        `Karyawan ${res.name} (${res.id}) beserta data terkait berhasil dihapus.`,
      )
    },
    [refresh],
  )

  const simulateClock = useCallback(
    async (empId: string) => {
      const res = await hrisApi.clockAttendance(empId)
      await refresh(false)
      const emp = state.employees.find((e) => e.id === empId)
      if (res.mode === 'in') {
        toast.success(`Clock-In ${emp?.name ?? empId} tercatat pukul ${res.time}.`)
      } else if (res.mode === 'out') {
        toast.success(`Clock-Out ${emp?.name ?? empId} tercatat pukul ${res.time}.`)
      } else {
        toast.info(`Jam pulang ${emp?.name ?? empId} diperbarui ke ${res.time}.`)
      }
    },
    [refresh, state.employees],
  )

  const updateAttendance = useCallback(
    async (empId: string, payload: AttendanceUpdatePayload) => {
      await hrisApi.updateAttendance(empId, payload)
      await refresh(false)
      const emp = state.employees.find((e) => e.id === empId)
      toast.success(
        `Rekap absensi ${emp?.name ?? empId} disimpan. Slip gaji otomatis tersinkronisasi.`,
      )
    },
    [refresh, state.employees],
  )

  const resetAttendance = useCallback(
    async (empId: string) => {
      await hrisApi.resetAttendance(empId)
      await refresh(false)
      const emp = state.employees.find((e) => e.id === empId)
      toast.info(`Rekap absensi ${emp?.name ?? empId} telah direset ke 0.`)
    },
    [refresh, state.employees],
  )

  const addLeaveRequest = useCallback(
    async (payload: LeaveRequestPayload) => {
      const created = await hrisApi.createLeaveRequest(payload)
      await refresh(false)
      toast.success(`Pengajuan ${created.id} berhasil disimpan.`)
    },
    [refresh],
  )

  const updateLeaveRequest = useCallback(
    async (id: string, payload: LeaveRequestPayload) => {
      const updated = await hrisApi.updateLeaveRequest(id, payload)
      await refresh(false)
      toast.success(`Pengajuan ${updated.id} berhasil diperbarui.`)
    },
    [refresh],
  )

  const decideLeaveRequest = useCallback(
    async (id: string, approved: boolean) => {
      const updated = await hrisApi.decideLeaveRequest(id, approved)
      await refresh(false)
      if (approved) {
        toast.success(
          `Pengajuan ${updated.id} disetujui. Absensi & kalkulasi gaji otomatis diperbarui.`,
        )
      } else {
        toast.warning(`Pengajuan ${updated.id} ditolak.`)
      }
    },
    [refresh],
  )

  const deleteLeaveRequest = useCallback(
    async (id: string) => {
      await hrisApi.deleteLeaveRequest(id)
      await refresh(false)
      toast.success(`Pengajuan ${id} berhasil dihapus.`)
    },
    [refresh],
  )

  const updatePayrollStatus = useCallback(
    async (empId: string, payrollStatus: PayrollStatus) => {
      const emp = await hrisApi.updatePayrollStatus(empId, payrollStatus)
      await refresh(false)
      toast.success(
        `Status slip gaji ${emp.name} diubah menjadi "${payrollStatus}".`,
      )
    },
    [refresh],
  )

  const updateCompensation = useCallback(
    async (empId: string, payload: CompensationUpdatePayload) => {
      const emp = await hrisApi.updateCompensation(empId, payload)
      await refresh(false)
      toast.success(`Komponen gaji ${emp.name} berhasil diperbarui.`)
    },
    [refresh],
  )

  const processAllPayroll = useCallback(
    async (deptFilter: DepartmentName | 'ALL') => {
      const res = await hrisApi.processAllPayroll(deptFilter)
      await refresh(false)
      toast.success(
        `${res.updatedCount} slip gaji berhasil diverifikasi & ditandai Dibayarkan.`,
      )
    },
    [refresh],
  )

  return {
    state: activeUserId ? state : EMPTY_STATE,
    isLoading: Boolean(activeUserId) && isLoading,
    isDbConnected,
    dbError,
    refresh,
    updateCompany,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    simulateClock,
    updateAttendance,
    resetAttendance,
    addLeaveRequest,
    updateLeaveRequest,
    decideLeaveRequest,
    deleteLeaveRequest,
    updatePayrollStatus,
    updateCompensation,
    processAllPayroll,
  }
}
