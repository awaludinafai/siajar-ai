import React from 'react';
import { LogIn, LogOut, Menu, Shield } from 'lucide-react';

interface TopBarProps {
  onToggleSidebar: () => void;
  onOpenProfile: () => void;
  onOpenAdmin: () => void;
  onGoDashboard: () => void;
  onOpenLogin: (mode?: 'user' | 'admin') => void;
  onLogout: () => void;
  activeTitle: string;
  appName: string;
  businessName: string;
  namaGuru: string;
  userEmail: string | null;
  userDisplayName: string | null;
  isAdmin: boolean;
  isOwnerAdmin?: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  onToggleSidebar,
  onOpenProfile,
  onOpenAdmin,
  onGoDashboard,
  onOpenLogin,
  onLogout,
  activeTitle,
  appName,
  businessName,
  namaGuru,
  userEmail,
  userDisplayName,
  isAdmin,
  isOwnerAdmin = false,
}) => {
  const displayName =
    namaGuru.trim() || userDisplayName?.trim() || 'Akun Guru';
  const subText = userEmail || businessName;
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'SA';

  return (
    <header className="no-print sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
      {/* Left: Hamburger + App Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Buka atau tutup menu samping"
          className="p-2 -ml-1 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b5ed7]"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onGoDashboard}
          className="flex items-baseline gap-2 min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b5ed7] rounded px-1"
        >
          <span
            className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {appName}
          </span>
          <span className="text-xs sm:text-sm font-semibold text-[#0b5ed7] truncate">
            ({activeTitle})
          </span>
        </button>
      </div>

      {/* Right: Admin / Auth Action + Account Info */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {isAdmin ? (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Shield className="w-3.5 h-3.5 text-emerald-300" />
            <span className="hidden sm:inline">{isOwnerAdmin ? 'Admin Pembuat' : 'Panel Admin'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onOpenLogin('admin')}
            title="Login khusus Admin Pembuat Aplikasi"
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Shield className="w-3.5 h-3.5 text-slate-600" />
            <span>Login Admin</span>
          </button>
        )}

        {userEmail ? (
          <button
            type="button"
            onClick={onLogout}
            title="Keluar dari akun"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Keluar</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onOpenLogin('user')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b5ed7] hover:bg-[#0951bd] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Masuk</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenProfile}
          className="flex items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-slate-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b5ed7]"
        >
          <div className="hidden sm:block text-right leading-tight">
            <div className="text-xs font-bold text-slate-900 max-w-[160px] truncate">
              {displayName}
            </div>
            <div className="text-[11px] font-medium text-slate-500 max-w-[160px] truncate">
              {subText}
            </div>
          </div>
          <div className="w-9 h-9 rounded-full bg-rose-100 text-rose-700 font-bold text-xs flex items-center justify-center shrink-0">
            {initials}
          </div>
        </button>
      </div>
    </header>
  );
};
