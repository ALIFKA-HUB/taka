/**
 * Shared client-side input validation helpers aligned 1:1 with backend Go auth rules.
 */

const STRICT_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(raw: string): boolean {
  const email = raw.trim();
  if (!email || email.length > 160 || email.includes('..')) return false;
  if (!STRICT_EMAIL_RE.test(email)) return false;
  const [local, domain] = email.split('@');
  if (!local || !domain) return false;
  if (local.startsWith('.') || local.endsWith('.')) return false;
  if (domain.startsWith('.') || domain.endsWith('.')) return false;
  return true;
}

export function validateEmailError(raw: string, label = 'Alamat email'): string | null {
  const email = raw.trim();
  if (!email) return `${label} wajib diisi.`;
  if (email.includes(' ')) return `${label} tidak boleh mengandung spasi.`;
  if (!email.includes('@')) return `${label} harus mengandung tanda "@" (contoh: nama@gmail.com).`;
  if (!isValidEmail(email)) {
    return `Format ${label.toLowerCase()} belum valid (contoh: nama@gmail.com).`;
  }
  return null;
}

export interface PasswordRulesStatus {
  minLen: boolean;
  maxLen: boolean;
  hasLetter: boolean;
  hasDigit: boolean;
  noSpaces: boolean;
  isValid: boolean;
}

export function checkPasswordRules(password: string): PasswordRulesStatus {
  const minLen = password.length >= 8;
  const maxLen = new TextEncoder().encode(password).length <= 72;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasDigit = /\d/.test(password);
  const noSpaces = !/\s/.test(password);
  return {
    minLen,
    maxLen,
    hasLetter,
    hasDigit,
    noSpaces,
    isValid: minLen && maxLen && hasLetter && hasDigit && noSpaces,
  };
}

export function validatePasswordError(password: string, label = 'Kata sandi'): string | null {
  if (!password) return `${label} wajib diisi.`;
  const rules = checkPasswordRules(password);
  if (!rules.minLen) return `${label} minimal 8 karakter.`;
  if (!rules.maxLen) return `${label} maksimal 72 karakter.`;
  if (!rules.noSpaces) return `${label} tidak boleh mengandung spasi.`;
  if (!rules.hasLetter || !rules.hasDigit) {
    return `${label} wajib mengandung kombinasi huruf dan angka (contoh: Takar2027).`;
  }
  return null;
}

export function validateNameError(raw: string, label: string, min = 2, max = 100): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return `${label} wajib diisi.`;
  if (trimmed.length < min) return `${label} minimal ${min} karakter.`;
  if (trimmed.length > max) return `${label} maksimal ${max} karakter.`;
  return null;
}

export function validateFixedCostError(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^\d+$/.test(trimmed)) return 'Biaya tetap harus berupa angka bulat tanpa titik/huruf.';
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return 'Biaya tetap tidak boleh negatif.';
  if (num > 1_000_000_000_000) return 'Biaya tetap maksimal Rp 1 triliun.';
  return null;
}
