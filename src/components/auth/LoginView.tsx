import { useState, type FormEvent } from 'react'
import {
  AlertCircle,
  Database,
  Layers,
  Lock,
  LogIn,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/context/AuthContext'

export function LoginView({
  theme,
  onToggleTheme,
}: {
  theme: 'light' | 'dark'
  onToggleTheme: () => void
}) {
  const { login, isHealthOk, hasUsers, dbName, healthError, recheckAuth } =
    useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(email.trim(), password)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Login gagal. Periksa email & password.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      {/* Minimal Top Bar */}
      <div className="flex items-center justify-between border-b border-border/75 px-5 py-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-[#141524] text-white dark:bg-indigo-600">
            <Layers className="size-4" />
          </span>
          <span className="text-base font-bold tracking-tight text-foreground">
            NusaHRIS
          </span>
          <Badge variant="outline" className="ml-1 text-[11px] font-semibold">
            RBAC 3 Role
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className={`hidden h-8 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-semibold sm:inline-flex ${
              isHealthOk
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
            }`}
          >
            <Database className="size-3.5" />
            <span>{isHealthOk ? `PostgreSQL (${dbName})` : 'DB Terputus'}</span>
          </Badge>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onToggleTheme}
            aria-label="Ganti tema terang atau gelap"
            className="size-9 rounded-full"
          >
            {theme === 'dark' ? (
              <Sun className="size-4" />
            ) : (
              <Moon className="size-4" />
            )}
          </Button>
        </div>
      </div>

      {/* Main Split Login Content */}
      <div className="grid flex-1 grid-cols-1 items-center gap-10 px-5 py-10 sm:px-10 lg:grid-cols-2 lg:px-16">
        <div className="mx-auto w-full max-w-lg space-y-6">
          <div className="space-y-3">
            <Badge className="border-[#DDD9FC] bg-[#F3F2FF] text-[#5B4CE6] dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
              <ShieldCheck className="size-3.5" />
              Role-Based Access Control (PostgreSQL Session)
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Sistem Manajemen Absensi &amp; Penggajian Terintegrasi
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Setiap sesi diverifikasi menggunakan cookie{' '}
              <code className="font-mono">HttpOnly</code> tersimpan di tabel{' '}
              <code className="font-mono">sessions</code> PostgreSQL dengan
              pemisahan wewenang ketat (<em>Separation of Duties</em>).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-card p-3.5">
              <p className="text-xs font-bold text-[#5B4CE6] dark:text-indigo-300">
                HR Admin
              </p>
              <p className="mt-1 text-[11.5px] text-muted-foreground">
                Master SDM, Absensi &amp; Cuti (Approval), User, Audit Log.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3.5">
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                Finance &amp; Payroll
              </p>
              <p className="mt-1 text-[11.5px] text-muted-foreground">
                Komponen gaji, verifikasi bayar, Export CSV, cetak slip.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3.5">
              <p className="text-xs font-bold text-sky-600 dark:text-sky-400">
                Karyawan (ESS)
              </p>
              <p className="mt-1 text-[11.5px] text-muted-foreground">
                Clock-In/Out, izin/lembur pribadi, dan slip gaji sendiri.
              </p>
            </div>
          </div>
        </div>

        <div className="mx-auto w-full max-w-md space-y-4">
          {!isHealthOk && (
            <Card className="border-rose-200 bg-rose-50/80 py-3 shadow-none dark:border-rose-500/35 dark:bg-rose-500/10">
              <CardContent className="flex items-start justify-between gap-3 px-4">
                <div className="flex items-start gap-2.5 text-xs text-rose-900 dark:text-rose-200">
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                  <div>
                    <p className="font-bold">PostgreSQL belum terhubung</p>
                    <p className="mt-0.5">{healthError}</p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  onClick={() => void recheckAuth()}
                  aria-label="Coba ulang koneksi"
                >
                  <RefreshCw className="size-3.5" />
                </Button>
              </CardContent>
            </Card>
          )}

          {isHealthOk && !hasUsers && (
            <Card className="border-amber-200 bg-amber-50/80 py-3 shadow-none dark:border-amber-500/35 dark:bg-amber-500/10">
              <CardContent className="space-y-1 px-4 text-xs text-amber-900 dark:text-amber-200">
                <p className="font-bold">Belum ada akun user di PostgreSQL</p>
                <p>
                  Buat akun <strong>HR Admin</strong> pertama dari terminal:
                </p>
                <code className="block rounded-md bg-background/80 px-2.5 py-1.5 font-mono text-[11.5px]">
                  npm run db:create-admin
                </code>
              </CardContent>
            </Card>
          )}

          <Card className="rounded-2xl border border-border/90 p-2 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg font-bold">
                <Lock className="size-4 text-[#5B4CE6] dark:text-indigo-400" />
                Masuk ke NusaHRIS
              </CardTitle>
              <CardDescription className="text-xs">
                Gunakan akun yang terdaftar di tabel <code className="font-mono">users</code> PostgreSQL.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="login-email">Email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="nama@perusahaan.co.id"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="login-password">Password</Label>
                  <Input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    placeholder="Minimal 8 karakter"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                <Button
                  type="submit"
                  disabled={submitting || !isHealthOk}
                  className="h-10 w-full rounded-[10px] bg-[#141524] text-sm font-semibold text-white hover:bg-[#1e2038] dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  <LogIn className="size-4" />
                  {submitting ? 'Memverifikasi...' : 'Masuk'}
                </Button>

                <div className="space-y-2 border-t border-border/75 pt-3.5">
                  <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                    Isi Cepat Akun Demo Lokal
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { label: 'HR Admin', email: 'hr.demo@nusahris.local' },
                      { label: 'Finance', email: 'finance.demo@nusahris.local' },
                      { label: 'Karyawan', email: 'employee.demo@nusahris.local' },
                    ].map((demo) => (
                      <Button
                        key={demo.email}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-[11.5px] font-semibold"
                        onClick={() => {
                          setEmail(demo.email)
                          setPassword('NusaDemo123!')
                          setError(null)
                        }}
                      >
                        {demo.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
