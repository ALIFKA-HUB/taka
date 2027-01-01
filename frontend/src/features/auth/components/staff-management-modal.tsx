import { useCallback, useEffect, useState } from 'react';
import { ChefHat, Loader2, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import {
  createWorkspaceStaff,
  deleteWorkspaceStaff,
  fetchWorkspaceStaff,
} from '@/features/auth/api/auth-api';
import { ApiError } from '@/lib/api-client';
import { formatDateTimeID } from '@/lib/format';
import { validateEmailError, validateNameError, validatePasswordError } from '@/lib/validation';
import type { StaffMember } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Input, Skeleton } from '@/components/ui/input';
import { ModalOverlay } from '@/components/ui/modal-overlay';

interface StaffManagementModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * OWNER-only dialog to create and revoke read-only kitchen STAFF accounts.
 * Kitchen accounts only see portion weights & SOP notes (0% HPP/margin exposure).
 */
export function StaffManagementModal({ open, onClose }: StaffManagementModalProps) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchWorkspaceStaff();
      setStaff(list);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal memuat daftar tim dapur.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadStaff();
    }
  }, [open, loadStaff]);

  const handleClose = () => {
    setFormError(null);
    onClose();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const nameErr = validateNameError(name, 'Nama staf', 2, 100);
    if (nameErr) {
      setFormError(nameErr);
      return;
    }
    const emailErr = validateEmailError(email, 'Email staf');
    if (emailErr) {
      setFormError(emailErr);
      return;
    }
    const passErr = validatePasswordError(password, 'Kata sandi staf');
    if (passErr) {
      setFormError(passErr);
      return;
    }

    setSubmitting(true);
    try {
      const created = await createWorkspaceStaff({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      toast.success(
        `Akun Staf Dapur "${created.name}" berhasil dibuat. Staf dapat langsung login dengan email tersebut.`
      );
      setName('');
      setEmail('');
      setPassword('');
      await loadStaff();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Gagal membuat akun staf dapur.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (member: StaffMember) => {
    if (
      !window.confirm(
        `Hapus akun staf "${member.name}" (${member.email})? Akses dapur mereka akan langsung dicabut.`
      )
    ) {
      return;
    }
    setDeletingId(member.id);
    try {
      await deleteWorkspaceStaff(member.id);
      toast.success(`Akun staf "${member.name}" telah dihapus.`);
      await loadStaff();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal menghapus akun staf.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <ModalOverlay
      open={open}
      onClose={handleClose}
      title="Kelola Tim Dapur"
      description="Buat akun khusus staf dapur agar bisa melihat takaran resep tanpa melihat modal atau keuntungan."
    >
      <div className="space-y-5">
        {/* Security Assurance Callout */}
        <div className="flex items-start gap-2.5 rounded-[14px] bg-[var(--fy-100)]/75 px-3.5 py-2.5 text-[12.5px] text-[var(--fy-accent-ink)]">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Aman untuk bisnis:</strong> Staf dapur hanya bisa membuka halaman{' '}
            <strong>Buku Resep Dapur</strong> (berat saji, berat mentah, hitung porsi, &amp; SOP).
            Harga beli, modal (HPP), dan untung otomatis diblokir.
          </span>
        </div>

        {/* Create Staff Form */}
        <form
          onSubmit={handleCreate}
          className="rounded-[18px] bg-[var(--muted)] p-4 space-y-3.5"
          noValidate
        >
          <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--foreground)]">
            <UserPlus className="h-4 w-4 text-[var(--fy-accent-ink)]" />
            <span>Tambah Akun Staf Dapur Baru</span>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-[12px] bg-[var(--fy-rose-bg)] px-3 py-2 text-[12.5px] font-medium text-[var(--fy-rose)]"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="staff-create-name"
                className="block text-[12px] font-medium text-[var(--foreground)] mb-1"
              >
                Nama Staf <span className="text-[var(--fy-rose)]">*</span>
              </label>
              <Input
                id="staff-create-name"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Contoh: Dina (Kepala Dapur)"
              />
            </div>
            <div>
              <label
                htmlFor="staff-create-email"
                className="block text-[12px] font-medium text-[var(--foreground)] mb-1"
              >
                Email Login Staf <span className="text-[var(--fy-rose)]">*</span>
              </label>
              <Input
                id="staff-create-email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="dapur@usahamu.id"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
            <div className="flex-1">
              <label
                htmlFor="staff-create-password"
                className="block text-[12px] font-medium text-[var(--foreground)] mb-1"
              >
                Kata Sandi <span className="text-[var(--fy-rose)]">*</span>{' '}
                <span className="font-normal text-[var(--fy-faint)]">
                  (8–72 karakter, huruf &amp; angka, tanpa spasi)
                </span>
              </label>
              <Input
                id="staff-create-password"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Contoh: Dapur2027"
              />
            </div>
            <Button type="submit" disabled={submitting} className="sm:shrink-0">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  Tambah Staf
                </>
              )}
            </Button>
          </div>
        </form>

        {/* Existing Staff List */}
        <div className="space-y-2.5">
          <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--fy-faint)]">
            Daftar Staf Aktif ({staff.length})
          </p>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : staff.length === 0 ? (
            <div className="rounded-[16px] border border-dashed border-[var(--border)] px-4 py-6 text-center">
              <ChefHat className="h-6 w-6 mx-auto text-[var(--fy-faint)]" />
              <p className="mt-2 text-[13.5px] font-medium text-[var(--foreground)]">
                Belum ada akun staf dapur
              </p>
              <p className="mt-0.5 text-[12.5px] text-[var(--muted-foreground)]">
                Tambahkan staf di atas kalau kamu ingin tim dapur bisa buka takaran resep lewat akun
                mereka sendiri.
              </p>
            </div>
          ) : (
            <ul className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
              {staff.map(member => (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--muted)]/70 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-[var(--foreground)] truncate">
                      {member.name}
                    </p>
                    <p className="text-[12px] text-[var(--muted-foreground)] truncate">
                      {member.email} · Dibuat {formatDateTimeID(member.created_at)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={deletingId === member.id}
                    onClick={() => void handleDelete(member)}
                    aria-label={`Hapus staf ${member.name}`}
                    className="text-[var(--fy-rose)] hover:bg-[var(--fy-rose-bg)] shrink-0"
                  >
                    {deletingId === member.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    Hapus
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </ModalOverlay>
  );
}
