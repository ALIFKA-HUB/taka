import { useState, type FormEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  User,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { TakaMascot } from '@/components/brand/taka-mascot';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api-client';
import { formatIDR } from '@/lib/format';
import {
  checkPasswordRules,
  validateEmailError,
  validateFixedCostError,
  validateNameError,
  validatePasswordError,
} from '@/lib/validation';
import type { RegisterPayload, RegisterResponse } from '@/types/api';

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
  1: { badge: 'Langkah 1 dari 4', tag: 'Buat Akun', title: 'Buat Akun Taka Dulu' },
  2: { badge: 'Wawancara 1 dari 3', tag: 'Profil Usaha', title: 'Kenalan Sama Usahamu' },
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

function rulePillClass(touched: boolean, ok: boolean): string {
  if (!touched) return 'bg-[var(--muted)] text-[var(--muted-foreground)]';
  return ok
    ? 'bg-[var(--fy-100)] text-[var(--fy-accent-ink)]'
    : 'bg-[var(--fy-rose-bg)] text-[var(--fy-rose)]';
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
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${rulePillClass(touched, it.ok)}`}
        >
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          {it.label}
        </span>
      ))}
    </div>
  );
}

function validateStaffInputs(
  ownerEmail: string,
  staffName: string,
  staffEmail: string,
  staffPassword: string
): Record<string, string> {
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
  return errs;
}

function saveOnboardingPrefs(workspaceId: number, businessType: string, primaryGoal: string) {
  try {
    if (businessType) {
      window.localStorage.setItem(`takarmargin-biztype-${workspaceId}`, businessType);
    }
    if (primaryGoal) {
      window.localStorage.setItem(`takarmargin-goal-${workspaceId}`, primaryGoal);
    }
  } catch {
    // ignore storage errors
  }
}

function RegisterStep1Account({
  ownerEmail,
  ownerPassword,
  showRegPassword,
  fieldErrors,
  onChangeEmail,
  onChangePassword,
  onToggleShowPassword,
  onNext,
}: {
  ownerEmail: string;
  ownerPassword: string;
  showRegPassword: boolean;
  fieldErrors: Record<string, string>;
  onChangeEmail: (val: string) => void;
  onChangePassword: (val: string) => void;
  onToggleShowPassword: () => void;
  onNext: (e: FormEvent) => void;
}) {
  return (
    <m.form
      key="reg-step-1"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      transition={{ duration: 0.18 }}
      onSubmit={onNext}
      className="space-y-4"
      noValidate
    >
      <p className="text-[13px] leading-relaxed text-[var(--muted-foreground)]">
        Cukup masukkan email dan kata sandi dulu. Setelah ini, Taka akan tanya 3 pertanyaan singkat
        untuk menyiapkan ruang usahamu.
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
          onChange={e => onChangeEmail(e.target.value)}
          placeholder="nama@usahamu.id"
          aria-invalid={Boolean(fieldErrors.ownerEmail)}
          className={`h-12 ${fieldErrors.ownerEmail ? 'ring-1 ring-[var(--fy-rose)]' : ''}`}
        />
        <InlineFieldError message={fieldErrors.ownerEmail} />
        {!fieldErrors.ownerEmail && (
          <p className="mt-1 text-[11.5px] text-[var(--fy-faint)]">
            Wajib mengandung tanda &ldquo;@&rdquo; &amp; domain valid (contoh: sari@gmail.com).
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
            onChange={e => onChangePassword(e.target.value)}
            placeholder="Contoh: Takar2027"
            aria-invalid={Boolean(fieldErrors.ownerPassword)}
            className={`h-12 pr-11 ${fieldErrors.ownerPassword ? 'ring-1 ring-[var(--fy-rose)]' : ''}`}
          />
          <button
            type="button"
            onClick={onToggleShowPassword}
            aria-label={showRegPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
            className="absolute right-3 top-1/2 -translate-y-1/2 grid h-8 w-8 place-items-center rounded-full text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
          >
            {showRegPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <PasswordRulesList password={ownerPassword} />
        <InlineFieldError message={fieldErrors.ownerPassword} />
      </div>

      <Button type="submit" className="w-full mt-2" size="lg">
        Lanjut Kenalan
        <ArrowRight className="h-4 w-4" />
      </Button>
    </m.form>
  );
}

function RegisterStep2Business({
  ownerName,
  workspaceName,
  businessType,
  fieldErrors,
  onChangeOwnerName,
  onChangeWorkspaceName,
  onChangeBusinessType,
  onBack,
  onNext,
}: {
  ownerName: string;
  workspaceName: string;
  businessType: string;
  fieldErrors: Record<string, string>;
  onChangeOwnerName: (val: string) => void;
  onChangeWorkspaceName: (val: string) => void;
  onChangeBusinessType: (val: string) => void;
  onBack: () => void;
  onNext: (e: FormEvent) => void;
}) {
  return (
    <m.form
      key="reg-step-2"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      transition={{ duration: 0.18 }}
      onSubmit={onNext}
      className="space-y-3.5"
      noValidate
    >
      <div className="rounded-[14px] bg-[var(--muted)]/80 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[var(--muted-foreground)]">
        &ldquo;Halo! Biar makin akrab, siapa nama kamu dan apa nama kedai atau usaha kuliner yang
        sedang dijalankan?&rdquo;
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
          onChange={e => onChangeOwnerName(e.target.value)}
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
          onChange={e => onChangeWorkspaceName(e.target.value)}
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
                onClick={() => onChangeBusinessType(active ? '' : cat)}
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
        <Button type="button" variant="outline" size="lg" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          Kembali
        </Button>
        <Button type="submit" size="lg" className="flex-1">
          Lanjut
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </m.form>
  );
}

function RegisterStep3FixedCost({
  firstOwnerName,
  workspaceName,
  fixedCostInput,
  primaryGoal,
  fieldErrors,
  onChangeFixedCost,
  onChangeGoal,
  onBack,
  onNext,
}: {
  firstOwnerName: string;
  workspaceName: string;
  fixedCostInput: string;
  primaryGoal: string;
  fieldErrors: Record<string, string>;
  onChangeFixedCost: (val: string) => void;
  onChangeGoal: (val: string) => void;
  onBack: () => void;
  onNext: (e: FormEvent) => void;
}) {
  const hasInput = Number(fixedCostInput.replace(/[^\d]/g, '')) > 0 || Boolean(primaryGoal);

  return (
    <m.form
      key="reg-step-3"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      transition={{ duration: 0.18 }}
      onSubmit={onNext}
      className="space-y-4"
      noValidate
    >
      <div className="rounded-[14px] bg-[var(--muted)]/80 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[var(--muted-foreground)]">
        &ldquo;Oke {firstOwnerName}! Kira-kira berapa biaya tetap bulanan{' '}
        <strong className="text-[var(--foreground)]">{workspaceName}</strong>? Semua di halaman ini
        opsional, boleh langsung dilewati.&rdquo;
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
          onChange={e => onChangeFixedCost(e.target.value.replace(/[^\d]/g, ''))}
          placeholder="0"
          aria-invalid={Boolean(fieldErrors.fixedCost)}
          className={`h-11 num-tabular ${fieldErrors.fixedCost ? 'ring-1 ring-[var(--fy-rose)]' : ''}`}
        />
        <InlineFieldError message={fieldErrors.fixedCost} />
        {!fieldErrors.fixedCost && (
          <p className="text-[11.5px] text-[var(--fy-accent-ink)] num-tabular">
            Terbaca: <strong>{formatIDR(Number(fixedCostInput) || 0)}</strong> / bulan (hanya angka,
            maks. Rp 1 triliun).
          </p>
        )}
        <div className="flex flex-wrap gap-1.5">
          {FIXED_COST_PRESETS.map(p => (
            <button
              key={p.value}
              type="button"
              onClick={() => onChangeFixedCost(String(p.value))}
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
                onClick={() => onChangeGoal(active ? '' : goal)}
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
        <Button type="button" variant="outline" size="lg" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          Kembali
        </Button>
        <Button type="submit" size="lg" className="flex-1">
          {hasInput ? 'Lanjut' : 'Lewati Dulu'}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </m.form>
  );
}

function RegisterStep4Staff({
  firstOwnerName,
  workspaceName,
  fixedCostInput,
  addStaffNow,
  staffName,
  staffEmail,
  staffPassword,
  fieldErrors,
  submitting,
  onToggleStaff,
  onChangeStaffName,
  onChangeStaffEmail,
  onChangeStaffPassword,
  onBack,
  onSubmit,
}: {
  firstOwnerName: string;
  workspaceName: string;
  fixedCostInput: string;
  addStaffNow: boolean;
  staffName: string;
  staffEmail: string;
  staffPassword: string;
  fieldErrors: Record<string, string>;
  submitting: boolean;
  onToggleStaff: (next: boolean) => void;
  onChangeStaffName: (val: string) => void;
  onChangeStaffEmail: (val: string) => void;
  onChangeStaffPassword: (val: string) => void;
  onBack: () => void;
  onSubmit: (e: FormEvent) => void;
}) {
  return (
    <m.form
      key="reg-step-4"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      transition={{ duration: 0.18 }}
      onSubmit={onSubmit}
      className="space-y-4"
      noValidate
    >
      <div className="rounded-[14px] bg-[var(--muted)]/80 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[var(--muted-foreground)]">
        &ldquo;Satu pertanyaan terakhir {firstOwnerName}: di dapur nanti masak sendiri dulu atau
        sekalian mau buatkan akun khusus Staf Dapur?&rdquo;
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onToggleStaff(false)}
          className={`rounded-[16px] p-3.5 text-left transition-[background-color,box-shadow] cursor-pointer fy-focus-ring ${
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
          onClick={() => onToggleStaff(true)}
          className={`rounded-[16px] p-3.5 text-left transition-[background-color,box-shadow] cursor-pointer fy-focus-ring ${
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
              aria-label="Nama Staf Dapur"
              maxLength={100}
              value={staffName}
              onChange={e => onChangeStaffName(e.target.value)}
              placeholder="Nama Staf (mis. Dina - Kepala Dapur)"
              aria-invalid={Boolean(fieldErrors.staffName)}
              className={`h-10 ${fieldErrors.staffName ? 'ring-1 ring-[var(--fy-rose)]' : ''}`}
            />
            <InlineFieldError message={fieldErrors.staffName} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <Input
                aria-label="Email Staf Dapur"
                type="email"
                value={staffEmail}
                onChange={e => onChangeStaffEmail(e.target.value)}
                placeholder="dapur@usahamu.id"
                aria-invalid={Boolean(fieldErrors.staffEmail)}
                className={`h-10 ${fieldErrors.staffEmail ? 'ring-1 ring-[var(--fy-rose)]' : ''}`}
              />
              <InlineFieldError message={fieldErrors.staffEmail} />
            </div>
            <div>
              <Input
                aria-label="Kata Sandi Staf Dapur"
                type="password"
                value={staffPassword}
                onChange={e => onChangeStaffPassword(e.target.value)}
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
        <Button type="button" variant="outline" size="lg" onClick={onBack} disabled={submitting}>
          <ArrowLeft className="h-4 w-4" />
          Kembali
        </Button>
        <Button type="submit" size="lg" className="flex-1" disabled={submitting}>
          {submitting ? (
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
    </m.form>
  );
}

export function RegisterWizard({
  registerAccount,
  onSuccess,
}: {
  registerAccount: (payload: RegisterPayload) => Promise<RegisterResponse>;
  onSuccess: () => void;
}) {
  const [regStep, setRegStep] = useState<1 | 2 | 3 | 4>(1);
  const [serverError, setServerError] = useState<string | null>(null);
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

  const handleStep1Next = (e: FormEvent) => {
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

  const handleStep2Next = (e: FormEvent) => {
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

  const handleStep3Next = (e: FormEvent) => {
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

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const costErr = validateFixedCostError(fixedCostInput);
    if (costErr) {
      setFieldErrors({ fixedCost: costErr });
      setRegStep(3);
      return;
    }

    if (addStaffNow) {
      const errs = validateStaffInputs(ownerEmail, staffName, staffEmail, staffPassword);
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
        monthly_fixed_cost_idr: Number(fixedCostInput.trim() || '0'),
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
      saveOnboardingPrefs(res.workspace.id, businessType, primaryGoal);
      toast.success(
        res.staff_created
          ? `Usaha "${res.workspace.name}" & akun staf dapur siap! Yuk kenalan dulu sama dasbor.`
          : `Usaha "${res.workspace.name}" berhasil dibuat! Yuk kenalan dulu sama dasbor.`
      );
      onSuccess();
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

  return (
    <m.div
      key="register-panel"
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -8 }}
      transition={{ duration: 0.2 }}
    >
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
          <RegisterStep1Account
            ownerEmail={ownerEmail}
            ownerPassword={ownerPassword}
            showRegPassword={showRegPassword}
            fieldErrors={fieldErrors}
            onChangeEmail={val => {
              setOwnerEmail(val);
              clearFieldError('ownerEmail');
            }}
            onChangePassword={val => {
              setOwnerPassword(val);
              clearFieldError('ownerPassword');
            }}
            onToggleShowPassword={() => setShowRegPassword(v => !v)}
            onNext={handleStep1Next}
          />
        )}

        {regStep === 2 && (
          <RegisterStep2Business
            ownerName={ownerName}
            workspaceName={workspaceName}
            businessType={businessType}
            fieldErrors={fieldErrors}
            onChangeOwnerName={val => {
              setOwnerName(val);
              clearFieldError('ownerName');
            }}
            onChangeWorkspaceName={val => {
              setWorkspaceName(val);
              clearFieldError('workspaceName');
            }}
            onChangeBusinessType={setBusinessType}
            onBack={() => {
              setServerError(null);
              setRegStep(1);
            }}
            onNext={handleStep2Next}
          />
        )}

        {regStep === 3 && (
          <RegisterStep3FixedCost
            firstOwnerName={firstOwnerName}
            workspaceName={workspaceName}
            fixedCostInput={fixedCostInput}
            primaryGoal={primaryGoal}
            fieldErrors={fieldErrors}
            onChangeFixedCost={val => {
              setFixedCostInput(val);
              clearFieldError('fixedCost');
            }}
            onChangeGoal={setPrimaryGoal}
            onBack={() => {
              setServerError(null);
              setRegStep(2);
            }}
            onNext={handleStep3Next}
          />
        )}

        {regStep === 4 && (
          <RegisterStep4Staff
            firstOwnerName={firstOwnerName}
            workspaceName={workspaceName}
            fixedCostInput={fixedCostInput}
            addStaffNow={addStaffNow}
            staffName={staffName}
            staffEmail={staffEmail}
            staffPassword={staffPassword}
            fieldErrors={fieldErrors}
            submitting={regSubmitting}
            onToggleStaff={setAddStaffNow}
            onChangeStaffName={val => {
              setStaffName(val);
              clearFieldError('staffName');
            }}
            onChangeStaffEmail={val => {
              setStaffEmail(val);
              clearFieldError('staffEmail');
            }}
            onChangeStaffPassword={val => {
              setStaffPassword(val);
              clearFieldError('staffPassword');
            }}
            onBack={() => {
              setServerError(null);
              setRegStep(3);
            }}
            onSubmit={handleRegisterSubmit}
          />
        )}
      </AnimatePresence>
    </m.div>
  );
}
