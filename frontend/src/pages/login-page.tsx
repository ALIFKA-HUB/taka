import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, m } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ChefHat,
  Loader2,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { toast } from 'sonner';
import { AuthBrandPanel } from '@/features/auth/components/auth-brand-panel';
import { RegisterWizard } from '@/features/auth/components/register-wizard';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { ApiError } from '@/lib/api-client';
import { isValidEmail } from '@/lib/validation';
import type { AuthUser } from '@/types/api';
import { TakaLogoMark, TakaMascot } from '@/components/brand/taka-mascot';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ThemeToggleButton } from '@/components/ui/theme-toggle-button';

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Alamat email wajib diisi.')
    .refine(
      isValidEmail,
      'Format email harus mengandung "@" dan domain valid (contoh: nama@gmail.com).'
    ),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type AuthMode = 'login' | 'register';

function LoginFormPanel({
  onLogin,
  onSwitchToRegister,
  onLoggedIn,
}: {
  onLogin: (email: string, password: string) => Promise<AuthUser>;
  onSwitchToRegister: () => void;
  onLoggedIn: (user: AuthUser) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [selectedDemo, setSelectedDemo] = useState<'OWNER' | 'STAFF' | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onLoginSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const authed = await onLogin(values.email, values.password);
      toast.success(`Selamat datang, ${authed.name}`);
      onLoggedIn(authed);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError(
          import.meta.env.DEV
            ? 'Tidak dapat terhubung ke server API. Pastikan backend berjalan di port 8080.'
            : 'Tidak dapat terhubung ke server API. Periksa koneksi internet lalu coba lagi.'
        );
      }
    }
  };

  const fillDemo = (role: 'OWNER' | 'STAFF') => {
    setServerError(null);
    setSelectedDemo(role);
    setValue('email', role === 'OWNER' ? 'owner@takarmargin.id' : 'staff@takarmargin.id', {
      shouldValidate: true,
    });
    setValue('password', 'TakarDemo2027!', { shouldValidate: true });
    toast.info(
      role === 'OWNER'
        ? 'Akun demo Pemilik sudah terisi. Klik "Masuk ke Aplikasi" untuk melihat Dasbor.'
        : 'Akun demo Staf Dapur sudah terisi. Klik "Masuk ke Aplikasi" untuk melihat Mode Dapur.'
    );
  };

  return (
    <m.div
      key="login-panel"
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 8 }}
      transition={{ duration: 0.2 }}
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[23px] font-semibold tracking-[-0.03em] text-[var(--foreground)]">
            Masuk ke Taka
          </h2>
          <p className="text-[13.5px] text-[var(--muted-foreground)] mt-1">
            Pakai akun Pemilik atau Staf Dapur, atau coba akun demo di bawah.
          </p>
        </div>
        <TakaMascot mood="happy" size={52} label="Taka menyambut" />
      </div>

      <form onSubmit={handleSubmit(onLoginSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[14px] bg-[var(--fy-rose-bg)] px-3.5 py-3 text-[13px] font-medium text-[var(--fy-rose)] shadow-[inset_0_0_0_1px_currentColor]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="email"
            className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5"
          >
            Alamat Email
          </label>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            placeholder="owner@takarmargin.id"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'login-email-err' : undefined}
            className="h-12"
            {...register('email')}
          />
          {errors.email && (
            <p
              id="login-email-err"
              className="mt-1.5 flex items-center gap-1 text-[12.5px] font-medium text-[var(--fy-rose)]"
            >
              <AlertCircle aria-hidden="true" className="h-3.5 w-3.5" />
              {errors.email.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-[13px] font-medium text-[var(--foreground)] mb-1.5"
          >
            Kata Sandi
          </label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="Masukkan kata sandi"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'login-password-err' : undefined}
            className="h-12"
            {...register('password')}
          />
          {errors.password && (
            <p
              id="login-password-err"
              className="mt-1.5 flex items-center gap-1 text-[12.5px] font-medium text-[var(--fy-rose)]"
            >
              <AlertCircle aria-hidden="true" className="h-3.5 w-3.5" />
              {errors.password.message}
            </p>
          )}
        </div>

        <Button type="submit" className="w-full mt-2" size="lg" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Memverifikasi Sesi...
            </>
          ) : (
            <>
              Masuk ke Aplikasi
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </form>

      <div className="mt-6 pt-5 border-t border-[var(--border)]">
        <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[var(--fy-faint)] mb-2.5">
          Coba Instan Pakai Data Contoh
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => fillDemo('OWNER')}
            className={`rounded-[14px] p-3 text-left transition-[background-color,box-shadow,transform] duration-200 cursor-pointer active:scale-[0.97] fy-focus-ring ${
              selectedDemo === 'OWNER'
                ? 'bg-[var(--fy-100)] shadow-[inset_0_0_0_1.5px_var(--fy-outline-stroke)]'
                : 'bg-[var(--muted)] hover:bg-[var(--fy-100)]/70'
            }`}
          >
            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--foreground)]">
              <ShieldCheck className="h-4 w-4 text-[var(--fy-accent-ink)]" />
              Demo Pemilik
            </span>
            <span className="block text-[11.5px] text-[var(--muted-foreground)] mt-0.5">
              Akses penuh &amp; simulasi
            </span>
          </button>

          <button
            type="button"
            onClick={() => fillDemo('STAFF')}
            className={`rounded-[14px] p-3 text-left transition-[background-color,box-shadow,transform] duration-200 cursor-pointer active:scale-[0.97] fy-focus-ring ${
              selectedDemo === 'STAFF'
                ? 'bg-[var(--fy-100)] shadow-[inset_0_0_0_1.5px_var(--fy-outline-stroke)]'
                : 'bg-[var(--muted)] hover:bg-[var(--fy-100)]/70'
            }`}
          >
            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--foreground)]">
              <ChefHat className="h-4 w-4 text-[var(--fy-accent-ink)]" />
              Demo Staf Dapur
            </span>
            <span className="block text-[11.5px] text-[var(--muted-foreground)] mt-0.5">
              Takaran saja · tanpa modal
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onSwitchToRegister}
          className="mt-3 w-full rounded-[14px] border border-dashed border-[var(--border)] px-3.5 py-2.5 text-center text-[12.5px] font-medium text-[var(--muted-foreground)] hover:border-[#1d7347] hover:text-[var(--foreground)] transition-colors cursor-pointer"
        >
          Mau mulai dari nol (ruang kerja kosong)?{' '}
          <span className="font-semibold text-[#1d7347] dark:text-[#7bd93a]">
            Buat Usaha Baru →
          </span>
        </button>
      </div>
    </m.div>
  );
}

export function LoginPage() {
  const { user, login, register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const mode: AuthMode = searchParams.get('mode') === 'register' ? 'register' : 'login';

  if (user) {
    return <Navigate to={user.role === 'OWNER' ? '/dashboard' : '/recipes'} replace />;
  }

  const switchMode = (next: AuthMode) => {
    setSearchParams(next === 'register' ? { mode: 'register' } : {}, { replace: true });
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--background)] p-3 md:p-[14px] grid grid-cols-1 lg:grid-cols-12 gap-[14px]">
      <AuthBrandPanel mode={mode} />

      <div className="order-1 lg:order-2 lg:col-span-7 xl:col-span-6 rounded-[26px] bg-[var(--muted)] p-4 sm:p-6 md:p-9 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--card)] px-3.5 py-2 text-[13px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors fy-focus-ring"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Beranda</span>
            </Link>
            <div className="lg:hidden flex items-center gap-2 pl-1">
              <TakaLogoMark size={26} />
              <span className="text-[17px] font-semibold tracking-[-0.03em] text-[var(--foreground)]">
                Taka
              </span>
            </div>
          </div>
          <ThemeToggleButton
            className="h-10 w-10 sm:h-11 sm:w-11"
            iconClassName="h-[18px] w-[18px]"
          />
        </div>

        <m.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[468px] mx-auto my-6"
        >
          <div className="fy-card p-6 sm:p-8">
            <div
              role="tablist"
              aria-label="Pilih mode masuk atau daftar usaha baru"
              className="mb-6 grid grid-cols-2 rounded-full bg-[var(--muted)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`h-10 rounded-full text-[13.5px] font-semibold transition-[color,background-color,box-shadow] cursor-pointer fy-focus-inset ${
                  mode === 'login'
                    ? 'bg-[var(--card)] text-[var(--foreground)] shadow-sm'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`h-10 rounded-full text-[13.5px] font-semibold transition-all cursor-pointer fy-focus-inset inline-flex items-center justify-center gap-1.5 ${
                  mode === 'register'
                    ? 'bg-[var(--card)] text-[var(--foreground)] shadow-sm'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                <Store className="h-3.5 w-3.5 text-[#1d7347] dark:text-[#7bd93a]" />
                Buat Usaha Baru
              </button>
            </div>

            <AnimatePresence mode="wait">
              {mode === 'login' ? (
                <LoginFormPanel
                  onLogin={login}
                  onSwitchToRegister={() => switchMode('register')}
                  onLoggedIn={authed =>
                    navigate(authed.role === 'OWNER' ? '/dashboard' : '/recipes', { replace: true })
                  }
                />
              ) : (
                <RegisterWizard
                  registerAccount={registerAccount}
                  onSuccess={() => navigate('/dashboard', { replace: true })}
                />
              )}
            </AnimatePresence>
          </div>
        </m.div>

        <p className="text-center text-[12px] text-[var(--fy-faint)]">
          Taka · Ruang kerja demo &amp; usaha baru terisolasi penuh di PostgreSQL Neon
        </p>
      </div>
    </div>
  );
}
