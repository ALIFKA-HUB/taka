import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChefHat,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Store,
  User,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { ApiError } from '@/lib/api-client';
import { formatIDR } from '@/lib/format';
import {
  checkPasswordRules,
  isValidEmail,
  validateEmailError,
  validateFixedCostError,
  validateNameError,
  validatePasswordError,
} from '@/lib/validation';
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

const BUSINESS_CATEGORIES = [
  'Warung Makan',
  'Kedai Kopi',
  'Katering',
  'Bakery / Kue',
  'Jajanan / Lainnya',
];

const BUSINESS_GOALS = [
  'Cari tahu untung asli tiap menu',
  'Jaga harga saat bahan naik',
  'Rapikan takaran & SOP dapur',
];

const FIXED_COST_PRESETS = [
  { label: 'Isi Nanti (Rp 0)', value: 0 },
  { label: 'Rp 2 jt', value: 2000000 },
  { label: 'Rp 4,5 jt', value: 4500000 },
  { label: 'Rp 8 jt', value: 8000000 },
];

const REGISTER_STEP_META: Record<1 | 2 | 3 | 4, { badge: string; tag: string; title: string }> = {
  1: {
    badge: 'Langkah 1 dari 4',
    tag: 'Buat Akun',
    title: 'Buat Akun Taka Dulu',
  },
  2: {
    badge: 'Wawancara 1 dari 3',
    tag: 'Profil Usaha',
    title: 'Kenalan Sama Usahamu',
  },
  3: {
    badge: 'Wawancara 2 dari 3',
    tag: 'Opsional · Boleh Lewati',
    title: 'Biaya Tetap & Fokus Utama',
  },
  4: {
    badge: 'Wawancara 3 dari 3',
    tag: 'Opsional · Langkah Terakhir',
    title: 'Masak Sendiri atau Ada Tim?',
  },
};

function FieldBadge({ required }: { required?: boolean }) {
  return required ? (
    <span className="ml-1.5 inline-flex items-center rounded-[5px] bg-[var(--fy-rose-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--fy-rose)]">
      Wajib
    </span>
  ) : (
    <span className="ml-1.5 inline-flex items-center rounded-[5px] bg-[var(--muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted-foreground)]">
      Opsional
    </span>
  );
}

function InlineFieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 flex items-center gap-1 text-[12px] font-medium text-[var(--fy-rose)]">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

function PasswordRulesList({ password }: { password: string }) {
  const rules = checkPasswordRules(password);
  const touched = password.length > 0;
  const items = [
    { ok: rules.minLen && rules.maxLen, label: '8–72 karakter' },
    { ok: rules.hasLetter && rules.hasDigit, label: 'Huruf & angka' },
    { ok: rules.noSpaces, label: 'Tanpa spasi' },
  ];
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {items.map(it => (
        <span
          key={it.label}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
            touched && it.ok
              ? 'bg-[var(--fy-100)] text-[var(--fy-accent-ink)]'
              : touched && !it.ok
                ? 'bg-[var(--fy-rose-bg)] text-[var(--fy-rose)]'
                : 'bg-[var(--muted)] text-[var(--muted-foreground)]'
          }`}
        >
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          {it.label}
        </span>
      ))}
    </div>
  );
}

export function LoginPage() {
  const { user, login, register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialMode: AuthMode = searchParams.get('mode') === 'register' ? 'register' : 'login';
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [serverError, setServerError] = useState<string | null>(null);
  const [selectedDemo, setSelectedDemo] = useState<'OWNER' | 'STAFF' | null>(null);

  // Account-first + 3-step conversational onboarding state for brand-new empty workspace
  const [regStep, setRegStep] = useState<1 | 2 | 3 | 4>(1);
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [ownerName, setOwnerName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [fixedCostInput, setFixedCostInput] = useState('0');
  const [primaryGoal, setPrimaryGoal] = useState('');
  const [addStaffNow, setAddStaffNow] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const clearFieldError = (key: string) => {
    setFieldErrors(prev => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  useEffect(() => {
    const paramMode = searchParams.get('mode');
    if (paramMode === 'register') setMode('register');
    else if (paramMode === 'login') setMode('login');
  }, [searchParams]);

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

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setServerError(null);
    setRegStep(1);
    setSearchParams(next === 'register' ? { mode: 'register' } : {}, { replace: true });
  };

  const onLoginSubmit = async (values: LoginFormValues) => {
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
        ? 'Akun demo Pemilik sudah terisi. Klik "Masuk ke Aplikasi" untuk melihat Dasbor.'
        : 'Akun demo Staf Dapur sudah terisi. Klik "Masuk ke Aplikasi" untuk melihat Mode Dapur.'
    );
  };

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const errs: Record<string, string> = {};
    const emailErr = validateEmailError(ownerEmail);
    if (emailErr) errs.ownerEmail = emailErr;
    const passErr = validatePasswordError(ownerPassword);
    if (passErr) errs.ownerPassword = passErr;

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setRegStep(2);
  };

  const handleStep2Next = (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const errs: Record<string, string> = {};
    const nameErr = validateNameError(ownerName, 'Nama pemilik', 2, 100);
    if (nameErr) errs.ownerName = nameErr;
    const wsErr = validateNameError(workspaceName, 'Nama usaha / kedai', 2, 120);
    if (wsErr) errs.workspaceName = wsErr;

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setRegStep(3);
  };

  const handleStep3Next = (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const costErr = validateFixedCostError(fixedCostInput);
    if (costErr) {
      setFieldErrors({ fixedCost: costErr });
      return;
    }
    setFieldErrors({});
    setRegStep(4);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const costErr = validateFixedCostError(fixedCostInput);
    if (costErr) {
      setFieldErrors({ fixedCost: costErr });
      setRegStep(3);
      return;
    }
    const parsedFixedCost = Number(fixedCostInput.trim() || '0');

    if (addStaffNow) {
      const errs: Record<string, string> = {};
      const sNameErr = validateNameError(staffName, 'Nama staf dapur', 2, 100);
      if (sNameErr) errs.staffName = sNameErr;
      const sEmailErr = validateEmailError(staffEmail, 'Email staf dapur');
      if (sEmailErr) {
        errs.staffEmail = sEmailErr;
      } else if (staffEmail.trim().toLowerCase() === ownerEmail.trim().toLowerCase()) {
        errs.staffEmail = 'Email staf dapur harus berbeda dari email pemilik.';
      }
      const sPassErr = validatePasswordError(staffPassword, 'Kata sandi staf');
      if (sPassErr) errs.staffPassword = sPassErr;

      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        return;
      }
    }
    setFieldErrors({});

    setRegSubmitting(true);
    try {
      const res = await registerAccount({
        workspace_name: workspaceName.trim(),
        monthly_fixed_cost_idr: parsedFixedCost,
        owner_name: ownerName.trim(),
        email: ownerEmail.trim(),
        password: ownerPassword,
        ...(addStaffNow
          ? {
              staff_name: staffName.trim(),
              staff_email: staffEmail.trim(),
              staff_password: staffPassword,
            }
          : {}),
      });
      try {
        if (businessType) {
          window.localStorage.setItem(`takarmargin-biztype-${res.workspace.id}`, businessType);
        }
        if (primaryGoal) {
          window.localStorage.setItem(`takarmargin-goal-${res.workspace.id}`, primaryGoal);
        }
      } catch {
        // ignore storage errors
      }
      toast.success(
        res.staff_created
          ? `Usaha "${res.workspace.name}" & akun staf dapur siap! Yuk kenalan dulu sama dasbor.`
          : `Usaha "${res.workspace.name}" berhasil dibuat! Yuk kenalan dulu sama dasbor.`
      );
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'Gagal membuat akun usaha baru. Silakan coba lagi.';
      setServerError(msg);
      if (err instanceof ApiError && err.status === 409 && !msg.toLowerCase().includes('staf')) {
        setRegStep(1);
      }
    } finally {
      setRegSubmitting(false);
    }
  };

  const firstOwnerName = ownerName.trim().split(/\s+/)[0] || 'kamu';
  const stepMeta = REGISTER_STEP_META[regStep];
  const hasStep3Input = Number(fixedCostInput.replace(/[^\d]/g, '')) > 0 || Boolean(primaryGoal);

  return (
    <div className="min-h-[100dvh] bg-[var(--background)] p-3 md:p-[14px] grid grid-cols-1 lg:grid-cols-12 gap-[14px]">
      {/* Left Concentric-Ring Dark Forest Panel (ordered below form on mobile so Login/Register is immediate) */}
      <div className="order-2 lg:order-1 lg:col-span-5 xl:col-span-6 fy-swirl !rounded-[26px] p-6 sm:p-8 md:p-11 xl:p-14 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <TakaLogoMark size={36} onDark />
            <span className="text-[22px] font-semibold tracking-[-0.035em] text-[#eef6f1]">
              Taka
            </span>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-[#eef6f1]/10 pl-1.5 pr-3 py-1 text-[12px] font-medium text-[#b9e6cb]">
            <TakaMascot mood="happy" size={28} onDark label="Maskot Taka" />
            Asisten Taka AI
          </span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="my-10 max-w-xl"
        >
          <span className="inline-block rounded-[6px] px-2.5 py-1 text-[11.5px] font-medium text-[#b9e6cb] shadow-[inset_0_0_0_1px_rgb(185_230_203/0.4)] mb-4">
            Kalkulator Modal &amp; Untung Kuliner · UMKM &amp; TEFA SMK
          </span>
          <h1 className="text-[30px] md:text-[36px] xl:text-[42px] font-semibold tracking-[-0.035em] leading-[1.1] text-[#eef6f1]">
            {mode === 'register'
              ? 'Mulai catat modal usahamu dari nol dengan rapi.'
              : 'Ketahui modal asli sebelum untungmu tergerus.'}
          </h1>
          <p className="text-[#b9d4c3] text-[15px] mt-4 leading-[1.6] max-w-[46ch]">
            {mode === 'register'
              ? 'Daftarkan kedai atau usaha kulinermu dalam 1 menit. Setelah masuk, Taka langsung memandumu langkah demi langkah mengenal dasbor.'
              : 'Hitung susut bahan saat dimasak, simulasikan kalau harga pasar naik, dan pisahkan akses dapur tanpa membocorkan modal.'}
          </p>

          <div className="mt-9 grid grid-cols-2 gap-x-7 gap-y-5 border-t border-[#eef6f1]/15 pt-7">
            <div>
              <p className="text-[16px] font-semibold tracking-[-0.02em] text-[#eef6f1]">
                Hitung Susut Masak
              </p>
              <p className="text-[13px] text-[#b9d4c3] mt-1 leading-relaxed">
                Otomatis menghitung berat mentah menjadi berat siap saji (AP → EP).
              </p>
            </div>
            <div>
              <p className="text-[16px] font-semibold tracking-[-0.02em] text-[#eef6f1]">
                Simulasi Harga Naik
              </p>
              <p className="text-[13px] text-[#b9d4c3] mt-1 leading-relaxed">
                Cek dampak kenaikan ayam atau cabai beserta saran harga jual baru.
              </p>
            </div>
            <div>
              <p className="text-[16px] font-semibold tracking-[-0.02em] text-[#eef6f1]">
                Asisten Taka AI
              </p>
              <p className="text-[13px] text-[#b9d4c3] mt-1 leading-relaxed">
                Tanya strategi harga, estimasi susut bahan, atau target balik modal.
              </p>
            </div>
            <div>
              <p className="text-[16px] font-semibold tracking-[-0.02em] text-[#eef6f1]">
                Mode Dapur Aman
              </p>
              <p className="text-[13px] text-[#b9d4c3] mt-1 leading-relaxed">
                Staf dapur hanya melihat takaran masak &amp; SOP tanpa info modal/untung.
              </p>
            </div>
          </div>
        </motion.div>

        <div className="text-[12.5px] text-[#b9d4c3]/80">
          Golang + PostgreSQL Neon · Dual-AI Copilot (Gemini + Groq) · Data Usaha Terisolasi
        </div>
      </div>

      {/* Right Calm Bento Well + Borderless Auth / Onboarding Card (first on mobile) */}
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

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[468px] mx-auto my-6"
        >
          <div className="fy-card p-6 sm:p-8">
            {/* Mode Switcher: Masuk | Buat Usaha Baru */}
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
                className={`h-10 rounded-full text-[13.5px] font-semibold transition-all cursor-pointer fy-focus-inset ${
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
                <motion.div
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

                  {/* Quick Demo Credentials + Start from Scratch CTA */}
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
                      onClick={() => switchMode('register')}
                      className="mt-3 w-full rounded-[14px] border border-dashed border-[var(--border)] px-3.5 py-2.5 text-center text-[12.5px] font-medium text-[var(--muted-foreground)] hover:border-[#1d7347] hover:text-[var(--foreground)] transition-colors cursor-pointer"
                    >
                      Mau mulai dari nol (ruang kerja kosong)?{' '}
                      <span className="font-semibold text-[#1d7347] dark:text-[#7bd93a]">
                        Buat Usaha Baru →
                      </span>
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="register-panel"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  {/* 4-Segment Progress Bar */}
                  <div className="mb-4 grid grid-cols-4 gap-1.5" aria-hidden="true">
                    {([1, 2, 3, 4] as const).map(n => (
                      <div
                        key={n}
                        className={`h-1.5 rounded-full transition-colors duration-300 ${
                          n <= regStep ? 'bg-[#1d7347] dark:bg-[#7bd93a]' : 'bg-[var(--muted)]'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Step Header */}
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[var(--fy-100)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--fy-accent-ink)]">
                          {stepMeta.badge}
                        </span>
                        <span className="text-[11.5px] text-[var(--fy-faint)]">{stepMeta.tag}</span>
                      </div>
                      <h2 className="mt-1.5 text-[22px] font-semibold tracking-[-0.03em] text-[var(--foreground)]">
                        {stepMeta.title}
                      </h2>
                    </div>
                    <TakaMascot
                      mood={regStep === 3 ? 'thinking' : 'happy'}
                      size={48}
                      label="Taka memandu pendaftaran"
                    />
                  </div>

                  {serverError && (
                    <div
                      role="alert"
                      className="mb-4 flex items-start gap-2 rounded-[14px] bg-[var(--fy-rose-bg)] px-3.5 py-2.5 text-[12.5px] font-medium text-[var(--fy-rose)] shadow-[inset_0_0_0_1px_currentColor]"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{serverError}</span>
                    </div>
                  )}

                  <AnimatePresence mode="wait">
                    {regStep === 1 && (
                      <motion.form
                        key="reg-step-1"
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.18 }}
                        onSubmit={handleStep1Next}
                        className="space-y-4"
                        noValidate
                      >
                        <p className="text-[13px] leading-relaxed text-[var(--muted-foreground)]">
                          Cukup masukkan email dan kata sandi dulu. Setelah ini, Taka akan tanya 3
                          pertanyaan singkat untuk menyiapkan ruang usahamu.
                        </p>

                        <div>
                          <label
                            htmlFor="reg-email"
                            className="flex items-center text-[13px] font-medium text-[var(--foreground)] mb-1.5"
                          >
                            Alamat Email
                            <FieldBadge required />
                          </label>
                          <Input
                            id="reg-email"
                            type="email"
                            autoComplete="email"
                            value={ownerEmail}
                            onChange={e => {
                              setOwnerEmail(e.target.value);
                              clearFieldError('ownerEmail');
                            }}
                            placeholder="nama@usahamu.id"
                            aria-invalid={Boolean(fieldErrors.ownerEmail)}
                            className={`h-12 ${fieldErrors.ownerEmail ? 'ring-1 ring-[var(--fy-rose)]' : ''}`}
                          />
                          <InlineFieldError message={fieldErrors.ownerEmail} />
                          {!fieldErrors.ownerEmail && (
                            <p className="mt-1 text-[11.5px] text-[var(--fy-faint)]">
                              Wajib mengandung tanda &ldquo;@&rdquo; &amp; domain valid (contoh:
                              sari@gmail.com).
                            </p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="reg-pass"
                            className="flex items-center text-[13px] font-medium text-[var(--foreground)] mb-1.5"
                          >
                            Kata Sandi
                            <FieldBadge required />
                          </label>
                          <div className="relative">
                            <Input
                              id="reg-pass"
                              type={showRegPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              value={ownerPassword}
                              onChange={e => {
                                setOwnerPassword(e.target.value);
                                clearFieldError('ownerPassword');
                              }}
                              placeholder="Contoh: Takar2027"
                              aria-invalid={Boolean(fieldErrors.ownerPassword)}
                              className={`h-12 pr-11 ${fieldErrors.ownerPassword ? 'ring-1 ring-[var(--fy-rose)]' : ''}`}
                            />
                            <button
                              type="button"
                              onClick={() => setShowRegPassword(v => !v)}
                              aria-label={showRegPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                              className="absolute right-3 top-1/2 -translate-y-1/2 grid h-8 w-8 place-items-center rounded-full text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                            >
                              {showRegPassword ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                          <PasswordRulesList password={ownerPassword} />
                          <InlineFieldError message={fieldErrors.ownerPassword} />
                        </div>

                        <Button type="submit" className="w-full mt-2" size="lg">
                          Lanjut Kenalan
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </motion.form>
                    )}

                    {regStep === 2 && (
                      <motion.form
                        key="reg-step-2"
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.18 }}
                        onSubmit={handleStep2Next}
                        className="space-y-3.5"
                        noValidate
                      >
                        <div className="rounded-[14px] bg-[var(--muted)]/80 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[var(--muted-foreground)]">
                          &ldquo;Halo! Biar makin akrab, siapa nama kamu dan apa nama kedai atau
                          usaha kuliner yang sedang dijalankan?&rdquo;
                        </div>

                        <div>
                          <label
                            htmlFor="reg-owner"
                            className="flex items-center text-[13px] font-medium text-[var(--foreground)] mb-1"
                          >
                            Nama Kamu / Pemilik
                            <FieldBadge required />
                          </label>
                          <Input
                            id="reg-owner"
                            maxLength={100}
                            value={ownerName}
                            onChange={e => {
                              setOwnerName(e.target.value);
                              clearFieldError('ownerName');
                            }}
                            placeholder="Contoh: Sari Wijaya (min. 2 huruf)"
                            aria-invalid={Boolean(fieldErrors.ownerName)}
                            className={`h-11 ${fieldErrors.ownerName ? 'ring-1 ring-[var(--fy-rose)]' : ''}`}
                          />
                          <InlineFieldError message={fieldErrors.ownerName} />
                        </div>

                        <div>
                          <label
                            htmlFor="reg-ws"
                            className="flex items-center text-[13px] font-medium text-[var(--foreground)] mb-1"
                          >
                            Nama Usaha / Kedai
                            <FieldBadge required />
                          </label>
                          <Input
                            id="reg-ws"
                            maxLength={120}
                            value={workspaceName}
                            onChange={e => {
                              setWorkspaceName(e.target.value);
                              clearFieldError('workspaceName');
                            }}
                            placeholder="Contoh: Warung Ayam Bakar Bu Sari"
                            aria-invalid={Boolean(fieldErrors.workspaceName)}
                            className={`h-11 ${fieldErrors.workspaceName ? 'ring-1 ring-[var(--fy-rose)]' : ''}`}
                          />
                          <InlineFieldError message={fieldErrors.workspaceName} />
                        </div>

                        <div>
                          <span className="flex items-center text-[13px] font-medium text-[var(--foreground)] mb-1.5">
                            Jenis Usaha Kuliner
                            <FieldBadge />
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {BUSINESS_CATEGORIES.map(cat => {
                              const active = businessType === cat;
                              return (
                                <button
                                  key={cat}
                                  type="button"
                                  onClick={() => setBusinessType(active ? '' : cat)}
                                  className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[#1d7347] text-white dark:bg-[#7bd93a] dark:text-[#04291a]'
                                      : 'bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                                  }`}
                                >
                                  {cat}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 pt-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="lg"
                            onClick={() => {
                              setServerError(null);
                              setRegStep(1);
                            }}
                          >
                            <ArrowLeft className="h-4 w-4" />
                            Kembali
                          </Button>
                          <Button type="submit" size="lg" className="flex-1">
                            Lanjut
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </motion.form>
                    )}

                    {regStep === 3 && (
                      <motion.form
                        key="reg-step-3"
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.18 }}
                        onSubmit={handleStep3Next}
                        className="space-y-4"
                        noValidate
                      >
                        <div className="rounded-[14px] bg-[var(--muted)]/80 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[var(--muted-foreground)]">
                          &ldquo;Oke {firstOwnerName}! Kira-kira berapa biaya tetap bulanan{' '}
                          <strong className="text-[var(--foreground)]">{workspaceName}</strong>?
                          Semua di halaman ini opsional, boleh langsung dilewati.&rdquo;
                        </div>

                        <div className="rounded-[16px] bg-[var(--muted)]/70 p-3.5 space-y-2.5">
                          <label
                            htmlFor="reg-fixed"
                            className="flex items-center text-[13px] font-semibold text-[var(--foreground)]"
                          >
                            Biaya Tetap per Bulan (Rp)
                            <FieldBadge />
                          </label>
                          <p className="text-[12px] leading-relaxed text-[var(--muted-foreground)]">
                            Sewa tempat, listrik, &amp; gaji tetap bulanan — dipakai untuk hitung{' '}
                            <strong>Target Balik Modal (BEP)</strong>.
                          </p>
                          <Input
                            id="reg-fixed"
                            type="text"
                            inputMode="numeric"
                            value={fixedCostInput}
                            onChange={e => {
                              setFixedCostInput(e.target.value.replace(/[^\d]/g, ''));
                              clearFieldError('fixedCost');
                            }}
                            placeholder="0"
                            aria-invalid={Boolean(fieldErrors.fixedCost)}
                            className={`h-11 num-tabular ${fieldErrors.fixedCost ? 'ring-1 ring-[var(--fy-rose)]' : ''}`}
                          />
                          <InlineFieldError message={fieldErrors.fixedCost} />
                          {!fieldErrors.fixedCost && (
                            <p className="text-[11.5px] text-[var(--fy-accent-ink)] num-tabular">
                              Terbaca: <strong>{formatIDR(Number(fixedCostInput) || 0)}</strong> /
                              bulan (hanya angka, maks. Rp 1 triliun).
                            </p>
                          )}
                          <div className="flex flex-wrap gap-1.5">
                            {FIXED_COST_PRESETS.map(p => (
                              <button
                                key={p.value}
                                type="button"
                                onClick={() => setFixedCostInput(String(p.value))}
                                className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer ${
                                  Number(fixedCostInput) === p.value
                                    ? 'bg-[#1d7347] text-white dark:bg-[#7bd93a] dark:text-[#04291a]'
                                    : 'bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                                }`}
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <span className="flex items-center text-[13px] font-medium text-[var(--foreground)] mb-1.5">
                            Apa yang paling ingin kamu bereskan dulu?
                            <FieldBadge />
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {BUSINESS_GOALS.map(goal => {
                              const active = primaryGoal === goal;
                              return (
                                <button
                                  key={goal}
                                  type="button"
                                  onClick={() => setPrimaryGoal(active ? '' : goal)}
                                  className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[#1d7347] text-white dark:bg-[#7bd93a] dark:text-[#04291a]'
                                      : 'bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                                  }`}
                                >
                                  {goal}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 pt-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="lg"
                            onClick={() => {
                              setServerError(null);
                              setRegStep(2);
                            }}
                          >
                            <ArrowLeft className="h-4 w-4" />
                            Kembali
                          </Button>
                          <Button type="submit" size="lg" className="flex-1">
                            {hasStep3Input ? 'Lanjut' : 'Lewati Dulu'}
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </motion.form>
                    )}

                    {regStep === 4 && (
                      <motion.form
                        key="reg-step-4"
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.18 }}
                        onSubmit={handleRegisterSubmit}
                        className="space-y-4"
                        noValidate
                      >
                        <div className="rounded-[14px] bg-[var(--muted)]/80 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[var(--muted-foreground)]">
                          &ldquo;Satu pertanyaan terakhir {firstOwnerName}: di dapur nanti masak
                          sendiri dulu atau sekalian mau buatkan akun khusus Staf Dapur?&rdquo;
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => setAddStaffNow(false)}
                            className={`rounded-[16px] p-3.5 text-left transition-all cursor-pointer fy-focus-ring ${
                              !addStaffNow
                                ? 'bg-[var(--fy-100)] shadow-[inset_0_0_0_1.5px_var(--fy-outline-stroke)]'
                                : 'bg-[var(--muted)] hover:bg-[var(--fy-100)]/50'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--foreground)]">
                              <User className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                              Masak Sendiri Dulu
                            </span>
                            <span className="block text-[11.5px] text-[var(--muted-foreground)] mt-1 leading-snug">
                              Langsung masuk dasbor. Akun staf bisa ditambah nanti di Tim Dapur.
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setAddStaffNow(true)}
                            className={`rounded-[16px] p-3.5 text-left transition-all cursor-pointer fy-focus-ring ${
                              addStaffNow
                                ? 'bg-[var(--fy-100)] shadow-[inset_0_0_0_1.5px_var(--fy-outline-stroke)]'
                                : 'bg-[var(--muted)] hover:bg-[var(--fy-100)]/50'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--foreground)]">
                              <UserPlus className="h-4 w-4 text-[var(--fy-accent-ink)]" />
                              Buat Akun Staf
                            </span>
                            <span className="block text-[11.5px] text-[var(--muted-foreground)] mt-1 leading-snug">
                              Staf hanya lihat takaran &amp; SOP tanpa bocor modal/untung.
                            </span>
                          </button>
                        </div>

                        {addStaffNow && (
                          <div className="rounded-[16px] bg-[var(--muted)]/80 p-3.5 space-y-2.5">
                            <p className="text-[12px] font-semibold text-[var(--foreground)]">
                              Data Login Staf Dapur
                            </p>
                            <div>
                              <Input
                                maxLength={100}
                                value={staffName}
                                onChange={e => {
                                  setStaffName(e.target.value);
                                  clearFieldError('staffName');
                                }}
                                placeholder="Nama Staf (mis. Dina - Kepala Dapur)"
                                aria-invalid={Boolean(fieldErrors.staffName)}
                                className={`h-10 ${fieldErrors.staffName ? 'ring-1 ring-[var(--fy-rose)]' : ''}`}
                              />
                              <InlineFieldError message={fieldErrors.staffName} />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <Input
                                  type="email"
                                  value={staffEmail}
                                  onChange={e => {
                                    setStaffEmail(e.target.value);
                                    clearFieldError('staffEmail');
                                  }}
                                  placeholder="dapur@usahamu.id"
                                  aria-invalid={Boolean(fieldErrors.staffEmail)}
                                  className={`h-10 ${fieldErrors.staffEmail ? 'ring-1 ring-[var(--fy-rose)]' : ''}`}
                                />
                                <InlineFieldError message={fieldErrors.staffEmail} />
                              </div>
                              <div>
                                <Input
                                  type="password"
                                  value={staffPassword}
                                  onChange={e => {
                                    setStaffPassword(e.target.value);
                                    clearFieldError('staffPassword');
                                  }}
                                  placeholder="Contoh: Dapur2027"
                                  aria-invalid={Boolean(fieldErrors.staffPassword)}
                                  className={`h-10 ${fieldErrors.staffPassword ? 'ring-1 ring-[var(--fy-rose)]' : ''}`}
                                />
                                <InlineFieldError message={fieldErrors.staffPassword} />
                              </div>
                            </div>
                            <PasswordRulesList password={staffPassword} />
                          </div>
                        )}

                        <div className="rounded-[12px] bg-[var(--fy-100)]/65 px-3.5 py-2.5 text-[12px] text-[var(--fy-accent-ink)] flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>
                            Ruang usaha <strong>{workspaceName}</strong> siap dibuat (
                            {formatIDR(Number(fixedCostInput) || 0)}/bln) + Tur Panduan otomatis.
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5 pt-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="lg"
                            onClick={() => {
                              setServerError(null);
                              setRegStep(3);
                            }}
                            disabled={regSubmitting}
                          >
                            <ArrowLeft className="h-4 w-4" />
                            Kembali
                          </Button>
                          <Button
                            type="submit"
                            size="lg"
                            className="flex-1"
                            disabled={regSubmitting}
                          >
                            {regSubmitting ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Menyiapkan Usaha...
                              </>
                            ) : (
                              <>
                                Selesai &amp; Masuk Dasbor
                                <ArrowRight className="h-4 w-4" />
                              </>
                            )}
                          </Button>
                        </div>
                      </motion.form>
                    )}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        <p className="text-center text-[12px] text-[var(--fy-faint)]">
          Taka · Ruang kerja demo &amp; usaha baru terisolasi penuh di PostgreSQL Neon
        </p>
      </div>
    </div>
  );
}
