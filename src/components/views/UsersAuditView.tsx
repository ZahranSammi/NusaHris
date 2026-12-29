import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  History,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCog,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/context/AuthContext'
import { hrisApi } from '@/lib/api'
import {
  ROLE_CODES,
  ROLE_LABELS,
  type AuditLogEntry,
  type ManagedUser,
  type RoleCode,
} from '@/types/auth'
import type { Employee } from '@/types/hris'

function roleBadgeClass(role: RoleCode): string {
  if (role === 'HR_ADMIN') {
    return 'border-[#DDD9FC] bg-[#F3F2FF] text-[#5B4CE6] dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300'
  }
  if (role === 'FINANCE') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
  }
  return 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300'
}

export function UsersAuditView({ employees }: { employees: Employee[] }) {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [logs, setLogs] = useState<AuditLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'users' | 'audit'>('users')

  const [formOpen, setFormOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null)

  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [roleCode, setRoleCode] = useState<RoleCode>('EMPLOYEE')
  const [empId, setEmpId] = useState<string>('NONE')
  const [empSearch, setEmpSearch] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const filteredEmpOptions = useMemo(() => {
    const q = empSearch.trim().toLowerCase()
    const matches = q
      ? employees.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.id.toLowerCase().includes(q) ||
            e.department.toLowerCase().includes(q),
        )
      : employees
    const limited = matches.slice(0, 50)
    if (empId !== 'NONE') {
      const current = employees.find((e) => e.id === empId)
      if (current && !limited.some((e) => e.id === current.id)) {
        return [current, ...limited.slice(0, 49)]
      }
    }
    return limited
  }, [employees, empSearch, empId])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [uRes, lRes] = await Promise.all([
        hrisApi.listUsers(),
        hrisApi.listAuditLogs(),
      ])
      setUsers(uRes)
      setLogs(lRes)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat data user.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([hrisApi.listUsers(), hrisApi.listAuditLogs()])
      .then(([uRes, lRes]) => {
        if (!active) return
        setUsers(uRes)
        setLogs(lRes)
      })
      .catch((err: unknown) => {
        if (!active) return
        toast.error(err instanceof Error ? err.message : 'Gagal memuat data user.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  function openCreate() {
    setEditingUser(null)
    setEmail('')
    setFullName('')
    setPassword('')
    setRoleCode('EMPLOYEE')
    setEmpId('NONE')
    setEmpSearch('')
    setIsActive(true)
    setFormOpen(true)
  }

  function openEdit(u: ManagedUser) {
    setEditingUser(u)
    setEmail(u.email)
    setFullName(u.fullName)
    setPassword('')
    setRoleCode(u.roleCode)
    setEmpId(u.empId ?? 'NONE')
    setEmpSearch('')
    setIsActive(u.isActive)
    setFormOpen(true)
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      const linkedEmpId = empId === 'NONE' ? null : empId
      if (editingUser) {
        await hrisApi.updateUser(editingUser.id, {
          email: email.trim(),
          fullName: fullName.trim(),
          password: password.trim() || undefined,
          roleCode,
          empId: linkedEmpId,
          isActive,
        })
        toast.success(`Akun ${email} berhasil diperbarui.`)
      } else {
        await hrisApi.createUser({
          email: email.trim(),
          fullName: fullName.trim(),
          password,
          roleCode,
          empId: linkedEmpId,
          isActive,
        })
        toast.success(`Akun ${email} (${ROLE_LABELS[roleCode]}) berhasil dibuat.`)
      }
      setFormOpen(false)
      await loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan akun.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setSubmitting(true)
    try {
      await hrisApi.deleteUser(deleteTarget.id)
      toast.success(`Akun ${deleteTarget.email} berhasil dihapus.`)
      setDeleteTarget(null)
      await loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus akun.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(String(v) as 'users' | 'audit')}
        >
          <TabsList className="h-9 bg-secondary p-1">
            <TabsTrigger value="users" className="px-3 text-xs font-semibold">
              <UserCog className="size-3.5" />
              Akun &amp; Role ({users.length})
            </TabsTrigger>
            <TabsTrigger value="audit" className="px-3 text-xs font-semibold">
              <History className="size-3.5" />
              Audit Log ({logs.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="size-3.5" />
            Muat Ulang
          </Button>
          <Button
            size="sm"
            onClick={openCreate}
            className="bg-[#5B4CE6] text-white hover:bg-[#4A3BD6]"
          >
            <Plus className="size-3.5" />
            Tambah Akun User
          </Button>
        </div>
      </div>

      {activeTab === 'users' && (
        <Card className="gap-0 rounded-2xl py-0 shadow-none ring-1 ring-border">
          <CardHeader className="border-b border-border/80 px-5 py-4">
            <CardTitle className="flex items-center gap-2 text-[15px] font-bold">
              <ShieldCheck className="size-4 text-[#5B4CE6]" />
              Manajemen Akun Login &amp; Assignment RBAC (3 Role)
            </CardTitle>
            <CardDescription className="text-xs">
              Tautkan akun ke NIP karyawan agar user dapat menggunakan Clock-In/Out,
              pengajuan cuti/lembur pribadi, serta melihat slip gaji miliknya sendiri.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/70 hover:bg-secondary/70">
                  <TableHead className="px-4 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    ID
                  </TableHead>
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Nama &amp; Email
                  </TableHead>
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Role
                  </TableHead>
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Scope
                  </TableHead>
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Tautan Karyawan
                  </TableHead>
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Status
                  </TableHead>
                  <TableHead className="px-4 text-right text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Aksi
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      Memuat daftar akun...
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="px-4 font-mono text-xs text-muted-foreground">
                        {u.id}
                      </TableCell>
                      <TableCell className="px-3">
                        <div className="font-semibold text-foreground">
                          {u.fullName}
                        </div>
                        <div className="text-[11.5px] text-muted-foreground">
                          {u.email}
                        </div>
                      </TableCell>
                      <TableCell className="px-3">
                        <Badge
                          variant="outline"
                          className={roleBadgeClass(u.roleCode)}
                        >
                          {u.roleLabel}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-3 font-mono text-xs text-muted-foreground">
                        {u.dataScope}
                      </TableCell>
                      <TableCell className="px-3 text-xs">
                        {u.empId ? (
                          <div>
                            <span className="font-mono font-medium">
                              {u.empId}
                            </span>
                            <div className="text-[11px] text-muted-foreground">
                              {u.employeeName ?? ''}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">
                            Belum ditautkan
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="px-3">
                        <Badge
                          variant="outline"
                          className={
                            u.isActive
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                          }
                        >
                          {u.isActive ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="icon-sm"
                            aria-label={`Edit ${u.email}`}
                            onClick={() => openEdit(u)}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon-sm"
                            disabled={u.id === currentUser?.id}
                            aria-label={`Hapus ${u.email}`}
                            onClick={() => setDeleteTarget(u)}
                            className="border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40 dark:border-rose-500/30 dark:text-rose-400"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {activeTab === 'audit' && (
        <Card className="gap-0 rounded-2xl py-0 shadow-none ring-1 ring-border">
          <CardHeader className="border-b border-border/80 px-5 py-4">
            <CardTitle className="flex items-center gap-2 text-[15px] font-bold">
              <History className="size-4 text-[#5B4CE6]" />
              Riwayat Audit Log (150 Aktivitas Terbaru)
            </CardTitle>
            <CardDescription className="text-xs">
              Mencatat setiap aksi login, perubahan SDM, absensi, approval cuti/lembur,
              perubahan nominal gaji, serta manajemen user.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/70 hover:bg-secondary/70">
                  <TableHead className="px-4 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Waktu
                  </TableHead>
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Aktor
                  </TableHead>
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Aksi
                  </TableHead>
                  <TableHead className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Resource / Target
                  </TableHead>
                  <TableHead className="px-4 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Detail
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      Belum ada aktivitas tercatat.
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="px-4 font-mono text-[11.5px] whitespace-nowrap text-muted-foreground">
                        {new Date(log.createdAt).toLocaleString('id-ID')}
                      </TableCell>
                      <TableCell className="px-3">
                        <div className="text-xs font-semibold text-foreground">
                          {log.actorEmail ?? 'System'}
                        </div>
                        {log.actorRole && (
                          <div className="text-[11px] text-muted-foreground">
                            {ROLE_LABELS[log.actorRole]}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="px-3">
                        <Badge variant="secondary" className="font-mono text-[11px]">
                          {log.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-3 font-mono text-xs text-foreground">
                        {log.resource}
                        {log.targetId ? ` / ${log.targetId}` : ''}
                      </TableCell>
                      <TableCell className="max-w-[320px] whitespace-normal px-4 font-mono text-[11px] text-muted-foreground">
                        {JSON.stringify(log.metadata)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Create / Edit User Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleSave} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {editingUser ? `Edit Akun — ${editingUser.id}` : 'Tambah Akun User Baru'}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Password di-hash menggunakan <code className="font-mono">scrypt</code> + salt acak.
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="u-name">Nama Lengkap</Label>
                <Input
                  id="u-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="u-email">Email Login</Label>
                <Input
                  id="u-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="u-pass">
                  {editingUser
                    ? 'Password Baru (kosongkan jika tidak diganti)'
                    : 'Password (minimal 8 karakter)'}
                </Label>
                <Input
                  id="u-pass"
                  type="password"
                  required={!editingUser}
                  minLength={editingUser ? undefined : 8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select
                  value={roleCode}
                  onValueChange={(v) => {
                    if (v !== null) setRoleCode(v as RoleCode)
                  }}
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue>{ROLE_LABELS[roleCode]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_CODES.map((rc) => (
                      <SelectItem key={rc} value={rc}>
                        {ROLE_LABELS[rc]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Status Akun</Label>
                <Select
                  value={isActive ? 'ACTIVE' : 'INACTIVE'}
                  onValueChange={(v) => setIsActive(v === 'ACTIVE')}
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue>{isActive ? 'Aktif' : 'Nonaktif'}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Aktif</SelectItem>
                    <SelectItem value="INACTIVE">Nonaktif</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label>Tautkan ke Karyawan (NIP)</Label>
                {employees.length > 50 && (
                  <Input
                    type="search"
                    value={empSearch}
                    onChange={(e) => setEmpSearch(e.target.value)}
                    placeholder={`Cari dari ${employees.length.toLocaleString('id-ID')} karyawan (nama, NIP, dept)...`}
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
                      {empId === 'NONE'
                        ? 'Tidak ditautkan'
                        : `${empId} — ${employees.find((e) => e.id === empId)?.name ?? ''}`}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Tidak ditautkan</SelectItem>
                    {filteredEmpOptions.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.id} — {e.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {employees.length > 50 && (
                  <p className="text-[11px] text-muted-foreground">
                    Menampilkan maks. 50 opsi agar pilihan tetap ringan. Ketik
                    nama atau NIP untuk mempersempit.
                  </p>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Menyimpan...' : 'Simpan Akun'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete User Confirm */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="size-5" />
              Hapus Akun {deleteTarget?.email}?
            </DialogTitle>
            <DialogDescription>
              Sesi login akun ini akan langsung terhapus. Data karyawan (jika
              tertaut) tetap aman di tabel <code className="font-mono">employees</code>.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={submitting}
              onClick={() => void handleDelete()}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              Hapus Akun
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
