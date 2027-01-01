import React from 'react';
import {
  BookMarked,
  BookOpen,
  BookOpenText,
  CalendarDays,
  CalendarRange,
  Check,
  Clock,
  GitBranch,
  History,
  LayoutDashboard,
  Layers,
  LogIn,
  LogOut,
  Shield,
  Target,
  UserCheck,
  X,
} from 'lucide-react';
import { LEFT_MENUS } from '../data/curriculum';
import { MenuSectionId } from '../types';

export type SidebarActiveItem =
  | 'dashboard'
  | MenuSectionId
  | 'riwayat'
  | 'panduan'
  | 'profil'
  | 'admin';

interface LeftMenuSidebarProps {
  activeItem: SidebarActiveItem;
  onSelectDashboard: () => void;
  onSelectMenu: (menuId: MenuSectionId) => void;
  onSelectTab: (tab: 'riwayat' | 'panduan' | 'profil' | 'admin') => void;
  completedMenus: Record<MenuSectionId, boolean>;
  savedCount: number;
  disabled?: boolean;
  mobileOpen: boolean;
  desktopCollapsed: boolean;
  onCloseMobile: () => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isOwnerAdmin?: boolean;
  appName?: string;
  businessName?: string;
  creatorName?: string;
  onOpenLogin: (mode?: 'user' | 'admin') => void;
  onLogout: () => void;
}

const MENU_ICONS: Record<MenuSectionId, React.ComponentType<{ className?: string }>> = {
  perangkat_ajar: Layers,
  analisis_alokasi_waktu: Clock,
  capaian_pembelajaran: Target,
  alur_tujuan_pembelajaran: GitBranch,
  program_semester: CalendarRange,
  program_tahunan: CalendarDays,
  modul_ajar: BookOpenText,
  materi_pembelajaran: BookMarked,
};

export const LeftMenuSidebar: React.FC<LeftMenuSidebarProps> = ({
  activeItem,
  onSelectDashboard,
  onSelectMenu,
  onSelectTab,
  completedMenus,
  savedCount,
  disabled = false,
  mobileOpen,
  desktopCollapsed,
  onCloseMobile,
  isAuthenticated,
  isAdmin,
  isOwnerAdmin = false,
  appName = 'SiAjar AI',
  businessName = 'Afweb Teknologi',
  creatorName = 'Awaludin Fadilah',
  onOpenLogin,
  onLogout,
}) => {
  const navContent = (
    <div className="flex flex-col h-full bg-[#0b5ed7] text-white select-none">
      {/* White Brand Header Box matching reference */}
      <div className="bg-white text-slate-900 h-20 px-4 border-b border-slate-200 flex items-center justify-between lg:justify-center relative shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectDashboard();
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b5ed7] rounded-md px-1"
        >
          <div className="w-10 h-10 rounded-xl bg-[#0b5ed7] text-white flex items-center justify-center shrink-0 shadow-xs">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="text-left">
            <div
              className="text-base font-extrabold tracking-tight text-slate-900 leading-none"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {appName}
            </div>
            <div className="text-[10px] font-semibold text-[#0b5ed7] mt-1 tracking-wide">
              Kurikulum Nasional
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu samping"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Blue Navigation List */}
      <nav aria-label="Menu Utama Aplikasi" className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {/* Dashboard */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            onSelectDashboard();
            onCloseMobile();
          }}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left text-[13px] transition-colors cursor-pointer disabled:opacity-60 ${
            activeItem === 'dashboard'
              ? 'bg-white/20 text-white font-semibold shadow-xs'
              : 'text-white/90 hover:bg-white/10 hover:text-white'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 shrink-0" />
          <span>Dashboard</span>
        </button>

        <div className="pt-2 pb-1 px-3.5 text-[11px] font-semibold text-blue-100/80">
          Perangkat Kurikulum
        </div>

        {/* 7 Menu Dokumen Kurikulum */}
        {LEFT_MENUS.map((menu) => {
          const Icon = MENU_ICONS[menu.id];
          const isActive = activeItem === menu.id;
          const hasDraft = completedMenus[menu.id];

          return (
            <button
              key={menu.id}
              type="button"
              disabled={disabled}
              onClick={() => {
                onSelectMenu(menu.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-left text-[13px] transition-colors cursor-pointer disabled:opacity-60 ${
                isActive
                  ? 'bg-white/20 text-white font-semibold shadow-xs'
                  : 'text-white/90 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="leading-snug truncate">{menu.label}</span>
              </span>
              {hasDraft && (
                <Check
                  aria-label="Memiliki draf"
                  className="w-3.5 h-3.5 text-emerald-300 shrink-0"
                />
              )}
            </button>
          );
        })}

        <div className="my-2 border-t border-white/15" />

        <div className="pt-1 pb-1 px-3.5 text-[11px] font-semibold text-blue-100/80">
          Administrasi & Referensi
        </div>

        {/* Riwayat Dokumen */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            onSelectTab('riwayat');
            onCloseMobile();
          }}
          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-left text-[13px] transition-colors cursor-pointer disabled:opacity-60 ${
            activeItem === 'riwayat'
              ? 'bg-white/20 text-white font-semibold shadow-xs'
              : 'text-white/90 hover:bg-white/10 hover:text-white'
          }`}
        >
          <span className="flex items-center gap-3 min-w-0">
            <History className="w-4 h-4 shrink-0" />
            <span>Riwayat Dokumen</span>
          </span>
          <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-white/15 text-white">
            {savedCount}
          </span>
        </button>

        {/* Panduan Kurikulum */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            onSelectTab('panduan');
            onCloseMobile();
          }}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left text-[13px] transition-colors cursor-pointer disabled:opacity-60 ${
            activeItem === 'panduan'
              ? 'bg-white/20 text-white font-semibold shadow-xs'
              : 'text-white/90 hover:bg-white/10 hover:text-white'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>Panduan Kurikulum</span>
        </button>

        {/* Profil Pembuat */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            onSelectTab('profil');
            onCloseMobile();
          }}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left text-[13px] transition-colors cursor-pointer disabled:opacity-60 ${
            activeItem === 'profil'
              ? 'bg-white/20 text-white font-semibold shadow-xs'
              : 'text-white/90 hover:bg-white/10 hover:text-white'
          }`}
        >
          <UserCheck className="w-4 h-4 shrink-0" />
          <span>Profil Pembuat</span>
        </button>

        {/* Panel Admin / Login Admin Aplikasi */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            if (isAdmin) {
              onSelectTab('admin');
            } else {
              onOpenLogin('admin');
            }
            onCloseMobile();
          }}
          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-left text-[13px] transition-colors cursor-pointer disabled:opacity-60 ${
            activeItem === 'admin'
              ? 'bg-white/20 text-white font-semibold shadow-xs'
              : 'text-white/90 hover:bg-white/10 hover:text-white'
          }`}
        >
          <span className="flex items-center gap-3 min-w-0">
            <Shield className="w-4 h-4 shrink-0" />
            <span>{isAdmin ? 'Panel Admin' : 'Login Admin'}</span>
          </span>
          {isAdmin && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-400/25 text-emerald-200">
              {isOwnerAdmin ? 'Pembuat' : 'Admin'}
            </span>
          )}
        </button>

        <div className="my-2 border-t border-white/15" />

        {/* Login / Logout action */}
        {isAuthenticated ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onLogout();
              onCloseMobile();
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left text-[13px] font-semibold text-rose-200 hover:bg-rose-500/20 hover:text-white transition-colors cursor-pointer disabled:opacity-60"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Keluar</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onOpenLogin('user');
              onCloseMobile();
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left text-[13px] font-semibold text-white bg-white/15 hover:bg-white/25 transition-colors cursor-pointer disabled:opacity-60"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>Masuk Akun</span>
          </button>
        )}
      </nav>

      {/* Bottom Creator Attribution */}
      <div className="p-3.5 border-t border-white/15 bg-[#0951bd] text-[11px] text-blue-100/90 shrink-0">
        <div className="font-semibold text-white">{businessName}</div>
        <div className="text-blue-100/80">{creatorName}</div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Blue Sidebar */}
      {!desktopCollapsed && (
        <aside
          aria-label="Sidebar Navigasi"
          className="no-print hidden lg:block w-64 shrink-0 h-screen sticky top-0 border-r border-[#0a53be] z-30"
        >
          {navContent}
        </aside>
      )}

      {/* Mobile / Tablet Drawer Overlay */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Sidebar Navigasi Mobile"
            className="relative w-64 max-w-[82vw] h-full shadow-xl z-10"
          >
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
