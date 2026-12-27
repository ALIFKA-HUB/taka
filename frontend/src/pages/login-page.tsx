import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'motion/react';
import { AlertCircle, ArrowRight, ChefHat, Loader2, Moon, ShieldCheck, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api-client';
import { TakaLogoMark, TakaMascot } from '@/components/brand/taka-mascot';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const loginSchema = z.object({
  email: z.string().trim().email('Masukkan alamat email yang valid.'),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { user, login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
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

  if (user) {
    return <Navigate to={user.role === 'OWNER' ? '/dashboard' : '/recipes'} replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const authed = await login(values.email, values.password);
      toast.success(`Selamat datang, ${authed.name}`);
      navigate(authed.role === 'OWNER' ? '/dashboard' : '/recipes', { replace: true });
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
        ? 'Kredensial demo OWNER terisi. Klik Masuk untuk membuka Dasbor Margin.'
        : 'Kredensial demo STAFF terisi. Klik Masuk untuk membuka Mode Dapur.'
    );
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--background)] p-3 md:p-[14px] grid grid-cols-1 lg:grid-cols-12 gap-[14px]">
      {/* Left Concentric-Ring Dark Forest Panel */}
      <div className="lg:col-span-6 fy-swirl !rounded-[26px] p-8 md:p-12 xl:p-14 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <TakaLogoMark size={36} onDark />
            <span className="text-[22px] font-semibold tracking-[-0.035em] text-[#eef6f1]">
              Taka
            </span>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-[#eef6f1]/10 pl-1.5 pr-3 py-1 text-[12px] font-medium text-[#b9e6cb]">
            <TakaMascot mood="happy" size={28} onDark label="Maskot Taka" />
            Taka Copilot AI
          </span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="my-12 max-w-xl"
        >
          <span className="inline-block rounded-[6px] px-2.5 py-1 text-[11.5px] font-medium text-[#b9e6cb] shadow-[inset_0_0_0_1px_rgb(185_230_203/0.4)] mb-4">
            Intelijen HPP Kuliner · UMKM &amp; TEFA SMK
          </span>
          <h1 className="text-[32px] md:text-[38px] xl:text-[42px] font-semibold tracking-[-0.035em] leading-[1.1] text-[#eef6f1]">
            Ketahui HPP riil sebelum margin tergerus.
          </h1>
          <p className="text-[#b9d4c3] text-[15px] mt-4 leading-[1.55] max-w-[46ch]">
            Hitung susut masak secara presisi, simulasikan lonjakan harga pasar dalam satu klik, dan
            konsultasikan strategi margin langsung bersama Taka Copilot.
          </p>

          <div className="mt-10 grid grid-cols-2 gap-x-8 gap-y-6 border-t border-[#eef6f1]/15 pt-7">
            <div>
              <p className="text-[17px] font-semibold tracking-[-0.02em] text-[#eef6f1]">AP → EP</p>
              <p className="text-[13px] text-[#b9d4c3] mt-1 leading-relaxed">
                Normalisasi rendemen &amp; susut masak dengan aritmetika desimal eksak.
              </p>
            </div>
            <div>
              <p className="text-[17px] font-semibold tracking-[-0.02em] text-[#eef6f1]">
                Taka Copilot
              </p>
              <p className="text-[13px] text-[#b9d4c3] mt-1 leading-relaxed">
                Asisten AI hybrid berbasis data DB untuk simulasi shock, yield, &amp; strategi BEP.
              </p>
            </div>
            <div>
              <p className="text-[17px] font-semibold tracking-[-0.02em] text-[#eef6f1]">
                ACID Ledger
              </p>
              <p className="text-[13px] text-[#b9d4c3] mt-1 leading-relaxed">
                Riwayat harga tercatat otomatis lewat penguncian baris FOR UPDATE.
              </p>
            </div>
            <div>
              <p className="text-[17px] font-semibold tracking-[-0.02em] text-[#eef6f1]">
                RBAC Dapur
              </p>
              <p className="text-[13px] text-[#b9d4c3] mt-1 leading-relaxed">
                Mode staf dapur &amp; Copilot terisolasi penuh tanpa bocoran HPP atau margin.
              </p>
            </div>
          </div>
        </motion.div>

        <div className="text-[12.5px] text-[#b9d4c3]/80">
          Golang (Gin + Raw SQL PostgreSQL) · Hybrid Gemini Copilot · HttpOnly Cookie
        </div>
      </div>

      {/* Right Calm Bento Well + Borderless Auth Card */}
      <div className="lg:col-span-6 rounded-[26px] bg-[var(--muted)] p-6 md:p-10 flex flex-col justify-between">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            className="grid h-11 w-11 place-items-center rounded-full bg-[var(--card)] text-[var(--foreground)] cursor-pointer transition-transform duration-200 hover:-translate-y-0.5 fy-focus-ring"
          >
            {isDark ? (
              <Sun className="h-[18px] w-[18px]" />
            ) : (
              <Moon className="h-[18px] w-[18px]" />
            )}
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[430px] mx-auto my-8"
        >
          <div className="fy-card p-7 sm:p-8">
            <div className="mb-6 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[24px] font-semibold tracking-[-0.03em] text-[var(--foreground)]">
                  Masuk ke Taka
                </h2>
                <p className="text-[14px] text-[var(--muted-foreground)] mt-1">
                  Gunakan akun Pemilik (OWNER) atau Kepala Dapur (STAFF).
                </p>
              </div>
              <TakaMascot mood="happy" size={54} label="Taka menyambut" />
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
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
                  className="h-12"
                  {...register('email')}
                />
                {errors.email && (
                  <p className="mt-1.5 flex items-center gap-1 text-[12.5px] font-medium text-[var(--fy-rose)]">
                    <AlertCircle className="h-3.5 w-3.5" />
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
                  className="h-12"
                  {...register('password')}
                />
                {errors.password && (
                  <p className="mt-1.5 flex items-center gap-1 text-[12.5px] font-medium text-[var(--fy-rose)]">
                    <AlertCircle className="h-3.5 w-3.5" />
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

            {/* Quick Demo Credentials for Judges */}
            <div className="mt-7 pt-6 border-t border-[var(--border)]">
              <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--fy-faint)] mb-3">
                Akses Demo Cepat
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => fillDemo('OWNER')}
                  className={`rounded-[14px] p-3.5 text-left transition-[background-color,box-shadow,transform] duration-200 cursor-pointer active:scale-[0.97] fy-focus-ring ${
                    selectedDemo === 'OWNER'
                      ? 'bg-[var(--fy-100)] shadow-[inset_0_0_0_1.5px_var(--fy-outline-stroke)]'
                      : 'bg-[var(--muted)] hover:bg-[var(--fy-100)]/70'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--foreground)]">
                    <ShieldCheck className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                    Demo Owner
                  </span>
                  <span className="block text-[12px] text-[var(--muted-foreground)] mt-0.5">
                    Dasbor, Simulator, BOM
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => fillDemo('STAFF')}
                  className={`rounded-[14px] p-3.5 text-left transition-[background-color,box-shadow,transform] duration-200 cursor-pointer active:scale-[0.97] fy-focus-ring ${
                    selectedDemo === 'STAFF'
                      ? 'bg-[var(--fy-100)] shadow-[inset_0_0_0_1.5px_var(--fy-outline-stroke)]'
                      : 'bg-[var(--muted)] hover:bg-[var(--fy-100)]/70'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--foreground)]">
                    <ChefHat className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                    Demo Staff
                  </span>
                  <span className="block text-[12px] text-[var(--muted-foreground)] mt-0.5">
                    Batch Scaling · 0% HPP
                  </span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>

        <p className="text-center text-[12px] text-[var(--fy-faint)]">
          TEFA Kuliner &amp; Kedai Nusantara · Siap Uji Lokal &amp; Neon Serverless
        </p>
      </div>
    </div>
  );
}
