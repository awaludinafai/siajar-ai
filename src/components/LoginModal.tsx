import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';

export type LoginMode = 'user' | 'admin';

interface LoginModalProps {
  open: boolean;
  initialMode?: LoginMode;
  canDismiss: boolean;
  onClose: () => void;
  onGoogleLogin: (mode: LoginMode) => Promise<void>;
  onCancelLogin?: () => void;
  errorMessage: string | null;
  errorCode?: string | null;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  open,
  initialMode = 'user',
  canDismiss,
  onClose,
  onGoogleLogin,
  onCancelLogin,
  errorMessage,
  errorCode = null,
}) => {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setLoading(false);
    }
  }, [open]);

  if (!open) return null;

  const isAdminMode = initialMode === 'admin';

  const handleLoginClick = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await onGoogleLogin(initialMode);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelClick = () => {
    setLoading(false);
    onCancelLogin?.();
  };

  // Dedicated, completely isolated Admin Login Portal
  if (isAdminMode) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-login-dialog-title"
        className="no-print fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden text-slate-100">
          <div className="px-6 py-5 bg-slate-950 border-b border-slate-800 relative">
            {canDismiss && (
              <button
                type="button"
                onClick={() => {
                  handleCancelClick();
                  onClose();
                }}
                aria-label="Tutup portal admin"
                className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <div className="flex items-center gap-3.5 pr-8">
              <div className="w-11 h-11 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] font-mono uppercase tracking-widest text-amber-300/90">
                  Akses Terbatas · Afweb Teknologi
                </p>
                <h2
                  id="admin-login-dialog-title"
                  className="text-lg font-extrabold tracking-tight text-white leading-tight mt-0.5"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Portal Masuk Administrator
                </h2>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <div className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700/70 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span>Verifikasi Identitas Administrator</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Portal ini terpisah khusus untuk administrator aplikasi. Masuk menggunakan akun Google terdaftar untuk mengelola dashboard statistik, harga paket, pengguna, dan pengaturan global.
              </p>
            </div>

            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-center gap-2.5">
                <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Dashboard statistik total pengguna, sekolah & dokumen</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Pengaturan harga paket berlangganan & kuota gratis</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Kontrol pengumuman global, akses admin & pemeliharaan</span>
              </li>
            </ul>

            {errorMessage && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 font-medium leading-relaxed space-y-1"
              >
                <p>{errorMessage}</p>
                {errorCode && (
                  <p className="text-[10px] font-mono text-rose-300/90">Kode: {errorCode}</p>
                )}
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={handleLoginClick}
                className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Memverifikasi Hak Akses Admin...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Verifikasi Akun Google Admin
                  </>
                )}
              </button>

              {loading && (
                <button
                  type="button"
                  onClick={handleCancelClick}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-500/30 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Batalkan & Reset Login
                </button>
              )}

              {canDismiss && (
                <button
                  type="button"
                  onClick={() => {
                    handleCancelClick();
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-transparent hover:bg-slate-800 text-slate-300 border border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Kembali
                </button>
              )}
            </div>

            <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
              <span>Role: Administrator Sistem</span>
              <span className="font-semibold text-slate-300">Afweb Teknologi</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Mandatory Full-Screen Google Login Gate (no Guest mode, no dismiss button, no external browser button)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-dialog-title"
      className="no-print fixed inset-0 z-50 bg-[#f4f7fb] flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
        <div className="px-6 py-6 bg-[#0b5ed7] text-white">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-white text-[#0b5ed7] flex items-center justify-center shadow-xs shrink-0">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h2
                id="login-dialog-title"
                className="text-xl font-extrabold tracking-tight leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                SiAjar AI
              </h2>
              <p className="text-xs text-blue-100 mt-0.5">
                Kurikulum Nasional · Permendikdasmen No. 13 Tahun 2025
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-slate-900">
              Masuk dengan Akun Google Anda
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Setiap pengguna wajib masuk menggunakan akun Google masing-masing agar profil satuan pendidikan, pengaturan kurikulum, dan seluruh riwayat dokumen bersifat pribadi serta terpisah antar akun.
            </p>
          </div>

          <ul className="space-y-2 text-xs text-slate-700 bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Akses pribadi terpisah per akun Google</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Riwayat dokumen hanya tampil pada akun pembuatnya</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Profil sekolah, Kepala Sekolah & pengaturan JP tersimpan di cloud</span>
            </li>
          </ul>

          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium leading-relaxed space-y-1"
            >
              <p>{errorMessage}</p>
              {errorCode && (
                <p className="text-[10px] font-mono text-rose-600">Kode: {errorCode}</p>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={handleLoginClick}
              className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-[#0b5ed7] hover:bg-[#0951bd] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Memverifikasi Akun Google...
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  Masuk dengan Akun Google
                </>
              )}
            </button>

            {loading && (
              <button
                type="button"
                onClick={handleCancelClick}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Batalkan & Reset Login
              </button>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0b5ed7]" />
              Login Wajib · Autentikasi Google
            </span>
            <span className="font-medium text-slate-600">Afweb Teknologi</span>
          </div>
        </div>
      </div>
    </div>
  );
};
