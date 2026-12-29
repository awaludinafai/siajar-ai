import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Loader2,
  Lock,
  LogIn,
  RefreshCw,
  Save,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { getMenuLabel } from '../data/curriculum';
import {
  addAdminUser,
  CREATOR_ADMIN_EMAIL,
  loadAdminsList,
  loadRegisteredUsersForAdmin,
  loadUserDocumentsForAdmin,
  removeAdminUser,
} from '../firebase';
import {
  AdminDashboardStats,
  AdminRecord,
  AdminUserSummary,
  AppGlobalConfig,
  SavedDocument,
} from '../types';
import { downloadAsWordDoc } from '../utils/exportDoc';

type AdminTabId = 'dashboard' | 'users' | 'pricing' | 'admins' | 'settings';

interface AdminPanelViewProps {
  isAdmin: boolean;
  currentUser: User | null;
  userEmail: string | null;
  appConfig: AppGlobalConfig;
  onSaveAppConfig: (next: AppGlobalConfig) => Promise<void>;
  onOpenAdminLogin: () => void;
  onBackToApp: () => void;
}

function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) && amount >= 0 ? amount : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe);
}

function formatDateId(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function escapeCsvCell(value: string | number): string {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const EMPTY_STATS: AdminDashboardStats = {
  totalUsers: 0,
  totalSchools: 0,
  totalDocuments: 0,
  jenjangCounts: {},
  mapelCounts: {},
  activeThisWeek: 0,
  users: [],
};

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  isAdmin,
  currentUser,
  userEmail,
  appConfig,
  onSaveAppConfig,
  onOpenAdminLogin,
  onBackToApp,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTabId>('dashboard');
  const [draftConfig, setDraftConfig] = useState<AppGlobalConfig>(appConfig);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [stats, setStats] = useState<AdminDashboardStats>(EMPTY_STATS);
  const [loadingStats, setLoadingStats] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [jenjangFilter, setJenjangFilter] = useState('ALL');
  const [userSort, setUserSort] = useState<'recent' | 'docs'>('recent');

  // Inspect user documents modal (Admin read-only)
  const [inspectedUser, setInspectedUser] = useState<AdminUserSummary | null>(null);
  const [inspectedDocs, setInspectedDocs] = useState<SavedDocument[]>([]);
  const [loadingInspectedDocs, setLoadingInspectedDocs] = useState(false);
  const [inspectedError, setInspectedError] = useState<string | null>(null);

  // Admin role management
  const [adminList, setAdminList] = useState<AdminRecord[]>([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);
  const [selectedCandidateUid, setSelectedCandidateUid] = useState('');
  const [adminActionBusy, setAdminActionBusy] = useState(false);
  const [adminActionError, setAdminActionError] = useState<string | null>(null);

  useEffect(() => {
    setDraftConfig(appConfig);
  }, [appConfig]);

  const fetchStats = async () => {
    if (!isAdmin) return;
    setLoadingStats(true);
    setStatsError(null);
    try {
      const data = await loadRegisteredUsersForAdmin();
      setStats(data);
    } catch {
      setStatsError('Gagal memuat statistik dan daftar pengguna dari Firestore.');
    } finally {
      setLoadingStats(false);
    }
  };

  const fetchAdmins = async () => {
    if (!isAdmin) return;
    setLoadingAdmins(true);
    setAdminActionError(null);
    try {
      const list = await loadAdminsList();
      setAdminList(list);
    } catch {
      setAdminActionError('Gagal memuat daftar admin tambahan dari Firestore.');
    } finally {
      setLoadingAdmins(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      void fetchStats();
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin && activeTab === 'admins') {
      void fetchAdmins();
    }
  }, [isAdmin, activeTab]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const list = stats.users.filter((u) => {
      if (jenjangFilter !== 'ALL' && (u.jenjang || 'Lainnya') !== jenjangFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.satuanPendidikan.toLowerCase().includes(q) ||
        u.namaGuru.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.mataPelajaran.toLowerCase().includes(q)
      );
    });
    if (userSort === 'docs') {
      return [...list].sort((a, b) => b.documentCount - a.documentCount);
    }
    return list;
  }, [stats.users, userSearch, jenjangFilter, userSort]);

  const jenjangEntries = useMemo(() => {
    return Object.entries(stats.jenjangCounts).sort((a, b) => b[1] - a[1]);
  }, [stats.jenjangCounts]);

  const topMapelEntries = useMemo(() => {
    return Object.entries(stats.mapelCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [stats.mapelCounts]);

  const topActiveUsers = useMemo(() => {
    return [...stats.users]
      .sort((a, b) => b.documentCount - a.documentCount)
      .slice(0, 5);
  }, [stats.users]);

  const avgDocsPerUser =
    stats.totalUsers > 0 ? (stats.totalDocuments / stats.totalUsers).toFixed(1) : '0';

  const adminCandidates = useMemo(() => {
    const existingAdminUids = new Set(adminList.map((a) => a.uid));
    return stats.users.filter(
      (u) =>
        u.email &&
        u.email.toLowerCase() !== CREATOR_ADMIN_EMAIL.toLowerCase() &&
        !existingAdminUids.has(u.uid)
    );
  }, [stats.users, adminList]);

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-slate-900 text-slate-100 border border-slate-700/80 rounded-2xl shadow-lg p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-white">
            Akses Terbatas — Panel Admin Sistem
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Area ini terpisah khusus untuk administrator dan pembuat aplikasi (
            <strong className="text-white">Awaludin Fadilah · Afweb Teknologi</strong>).
            {userEmail ? (
              <>
                {' '}
                Akun saat ini (<strong className="text-amber-300">{userEmail}</strong>) tidak memiliki hak akses administrator.
              </>
            ) : (
              ' Silakan verifikasi melalui Portal Masuk Administrator.'
            )}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Buka Portal Login Admin
            </button>
            <button
              type="button"
              onClick={onBackToApp}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSave = async (message: string, override?: AppGlobalConfig) => {
    const payload = override || draftConfig;
    setSaving(true);
    setSavedOk(null);
    setSaveError(null);
    try {
      await onSaveAppConfig(payload);
      setDraftConfig(payload);
      setSavedOk(message);
      window.setTimeout(() => setSavedOk(null), 3500);
    } catch {
      setSaveError('Gagal menyimpan perubahan ke Cloud Firestore. Pastikan akun admin valid.');
    } finally {
      setSaving(false);
    }
  };

  const handleInspectUser = async (userSummary: AdminUserSummary) => {
    setInspectedUser(userSummary);
    setInspectedDocs([]);
    setInspectedError(null);
    setLoadingInspectedDocs(true);
    try {
      const docs = await loadUserDocumentsForAdmin(userSummary.uid);
      setInspectedDocs(docs);
    } catch {
      setInspectedError('Gagal memuat dokumen pengguna ini dari Firestore.');
    } finally {
      setLoadingInspectedDocs(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Satuan Pendidikan',
      'Kepala Sekolah',
      'Guru / Pengguna',
      'Email Akun',
      'Jenjang',
      'Mata Pelajaran',
      'Jumlah Dokumen',
      'Aktif Terakhir',
    ];
    const rows = filteredUsers.map((u) => [
      u.satuanPendidikan || '-',
      u.namaKepalaSekolah || '-',
      u.namaGuru || u.displayName || '-',
      u.email || '-',
      u.jenjang || '-',
      u.mataPelajaran || '-',
      u.documentCount,
      formatDateId(u.updatedAt),
    ]);
    const csvContent =
      '\uFEFF' +
      [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `data-pengguna-siajar-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleAddAdmin = async () => {
    if (!currentUser || !selectedCandidateUid) return;
    const target = adminCandidates.find((u) => u.uid === selectedCandidateUid);
    if (!target) return;
    setAdminActionBusy(true);
    setAdminActionError(null);
    try {
      await addAdminUser(currentUser, target.uid, target.email);
      setSelectedCandidateUid('');
      await fetchAdmins();
      setSavedOk(`Hak akses admin berhasil diberikan kepada ${target.email}.`);
      window.setTimeout(() => setSavedOk(null), 3500);
    } catch {
      setAdminActionError('Gagal menambahkan admin baru. Pastikan akun valid dan aturan Firestore mengizinkan.');
    } finally {
      setAdminActionBusy(false);
    }
  };

  const handleRemoveAdmin = async (record: AdminRecord) => {
    if (record.email.toLowerCase() === CREATOR_ADMIN_EMAIL.toLowerCase()) return;
    setAdminActionBusy(true);
    setAdminActionError(null);
    try {
      await removeAdminUser(record.uid);
      await fetchAdmins();
      setSavedOk(`Hak akses admin untuk ${record.email} telah dicabut.`);
      window.setTimeout(() => setSavedOk(null), 3500);
    } catch {
      setAdminActionError('Gagal mencabut hak akses admin.');
    } finally {
      setAdminActionBusy(false);
    }
  };

  const tabs: {
    id: AdminTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'users', label: 'Data Pengguna', icon: Users, badge: stats.totalUsers },
    { id: 'pricing', label: 'Harga & Paket', icon: CreditCard },
    { id: 'admins', label: 'Akses Admin', icon: Shield, badge: adminList.length + 1 },
    { id: 'settings', label: 'Pengaturan Sistem', icon: Settings },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Dark Admin Console Header */}
      <section className="bg-slate-900 text-white rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border border-slate-800">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-amber-300/90">
              Admin Console · {appConfig.businessName}
            </p>
            <h1
              className="text-lg sm:text-xl font-bold tracking-tight mt-0.5"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Dashboard Administrator {appConfig.appName}
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              Login sebagai: <strong className="text-white">{userEmail}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToApp}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Mode Guru
          </button>
          <button
            type="button"
            disabled={loadingStats}
            onClick={() => {
              void fetchStats();
              if (activeTab === 'admins') void fetchAdmins();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingStats ? 'animate-spin' : ''}`} />
            Segarkan Data
          </button>
        </div>
      </section>

      {/* Scrollable Admin Sub-Navigation Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 border-b border-slate-200">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSavedOk(null);
                setSaveError(null);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && (
                <span
                  className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Feedback Notifications */}
      {savedOk && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-800 font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {savedOk}
        </div>
      )}
      {saveError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {saveError}
        </div>
      )}
      {statsError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800">
          {statsError}
        </div>
      )}

      {/* TAB 1: RINGKASAN DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* 4 Live KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Total User Terdaftar
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                  {loadingStats ? '…' : stats.totalUsers}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">Akun tersimpan di cloud</p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#0b5ed7] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Satuan Pendidikan
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
                  {loadingStats ? '…' : stats.totalSchools}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">Sekolah unik terdaftar</p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Total Dokumen Cloud
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-indigo-700 font-mono tabular-nums mt-1">
                  {loadingStats ? '…' : stats.totalDocuments}
                </p>
                <p className="text-[11px] text-slate-500 mt-1 font-mono">
                  Rata-rata {avgDocsPerUser} / user
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Aktif 7 Hari Terakhir
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-amber-600 font-mono tabular-nums mt-1">
                  {loadingStats ? '…' : stats.activeThisWeek}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">Pengguna aktif minggu ini</p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Activity className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Analytics Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Sebaran Jenjang & Mapel */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl shadow-xs p-5 sm:p-6 space-y-5">
              <div className="space-y-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Sebaran Jenjang Pengguna
                  </h2>
                  <p className="text-xs text-slate-500">
                    Dihitung langsung dari profil akun terdaftar di Firestore.
                  </p>
                </div>

                {jenjangEntries.length === 0 ? (
                  <p className="text-xs text-slate-500 py-5 text-center">
                    {loadingStats
                      ? 'Memuat data sebaran jenjang...'
                      : 'Belum ada data pengguna terdaftar untuk ditampilkan.'}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {jenjangEntries.map(([jenjang, count]) => {
                      const pct =
                        stats.totalUsers > 0 ? Math.round((count / stats.totalUsers) * 100) : 0;
                      return (
                        <div key={jenjang} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-800">{jenjang}</span>
                            <span className="font-mono tabular-nums text-slate-600">
                              {count} user ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#0b5ed7] transition-all"
                              style={{ width: `${Math.max(4, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {topMapelEntries.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    Mata Pelajaran Paling Banyak Dipakai
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {topMapelEntries.map(([mapel, count]) => (
                      <div
                        key={mapel}
                        className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-slate-800 font-medium truncate">{mapel}</span>
                        <span className="font-mono font-bold text-[#0b5ed7] shrink-0">
                          {count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Kontrol Cepat Khusus Admin */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl shadow-xs p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">
                    Kontrol Cepat Sistem & Monetisasi
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('pricing')}
                    className="text-xs font-semibold text-[#0b5ed7] hover:underline cursor-pointer"
                  >
                    Atur Harga →
                  </button>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">Status Monetisasi / Harga</p>
                      <p className="text-[11px] text-slate-500">
                        {appConfig.pricingEnabled
                          ? `Aktif · Pro ${formatRupiah(appConfig.planProPrice)}`
                          : 'Gratis penuh untuk semua pengguna'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        const next = {
                          ...appConfig,
                          pricingEnabled: !appConfig.pricingEnabled,
                        };
                        void handleSave(
                          next.pricingEnabled
                            ? 'Mode Berbayar / Freemium diaktifkan.'
                            : 'Mode Gratis Penuh diaktifkan.',
                          next
                        );
                      }}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60 shrink-0 ${
                        appConfig.pricingEnabled
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                      }`}
                    >
                      {appConfig.pricingEnabled ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">Mode Pemeliharaan (Maintenance)</p>
                      <p className="text-[11px] text-slate-500">
                        {appConfig.maintenanceMode
                          ? 'Generator non-admin sementara dijeda'
                          : 'Sistem online & normal'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        const next = {
                          ...appConfig,
                          maintenanceMode: !appConfig.maintenanceMode,
                        };
                        void handleSave(
                          next.maintenanceMode
                            ? 'Mode Pemeliharaan diaktifkan (pengguna non-admin dijeda).'
                            : 'Mode Pemeliharaan dimatikan. Aplikasi kembali normal.',
                          next
                        );
                      }}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60 shrink-0 ${
                        appConfig.maintenanceMode
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                      }`}
                    >
                      {appConfig.maintenanceMode ? 'Aktif' : 'Normal'}
                    </button>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                    <span className="text-slate-600">Kuota Gratis / Bulan</span>
                    <span className="font-mono font-bold text-slate-900">
                      {appConfig.freeQuotaPerMonth} dokumen
                    </span>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                    <span className="text-slate-600">{appConfig.planSchoolName}</span>
                    <span className="font-mono font-bold text-slate-900">
                      {formatRupiah(appConfig.planSchoolPrice)} / bln
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Tahun Ajaran Default</span>
                <span className="font-mono font-semibold text-slate-800">
                  {appConfig.defaultTahunAjaran} · {appConfig.defaultSemester}
                </span>
              </div>
            </section>
          </div>

          {/* Top Pengguna & Sekolah Paling Aktif */}
          <section className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Pengguna & Sekolah Paling Aktif
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('users')}
                className="text-xs font-semibold text-[#0b5ed7] hover:underline cursor-pointer"
              >
                Kelola Semua ({stats.totalUsers}) →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-slate-700">
                    <th className="py-2.5 px-3 text-left font-bold">Satuan Pendidikan</th>
                    <th className="py-2.5 px-3 text-left font-bold">Guru / Akun</th>
                    <th className="py-2.5 px-3 text-left font-bold">Jenjang</th>
                    <th className="py-2.5 px-3 text-right font-bold">Dokumen</th>
                    <th className="py-2.5 px-3 text-right font-bold">Aktif Terakhir</th>
                    <th className="py-2.5 px-3 text-right font-bold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {topActiveUsers.map((u) => (
                    <tr key={u.uid} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {u.satuanPendidikan || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {u.namaGuru || u.displayName || u.email || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{u.jenjang || '-'}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#0b5ed7]">
                        {u.documentCount}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-500 font-mono">
                        {formatDateId(u.updatedAt)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleInspectUser(u)}
                          className="inline-flex items-center gap-1 text-[#0b5ed7] hover:underline font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))}
                  {topActiveUsers.length === 0 && !loadingStats && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-500">
                        Belum ada pengguna terdaftar.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: DATA PENGGUNA */}
      {activeTab === 'users' && (
        <section className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Daftar Akun Sekolah & Guru Terdaftar ({filteredUsers.length})
              </h2>
              <p className="text-xs text-slate-500">
                Setiap pengguna hanya melihat riwayat miliknya sendiri. Admin dapat memantau dan mengekspor laporan di sini.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Cari sekolah, guru, email..."
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7] w-48 sm:w-52"
                />
              </div>
              <select
                value={jenjangFilter}
                onChange={(e) => setJenjangFilter(e.target.value)}
                aria-label="Filter jenjang"
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:border-[#0b5ed7] focus:outline-none"
              >
                <option value="ALL">Semua Jenjang</option>
                <option value="PAUD">PAUD</option>
                <option value="SD">SD</option>
                <option value="SMP">SMP</option>
                <option value="SMA">SMA</option>
                <option value="SMK">SMK</option>
                <option value="SLB">SLB</option>
              </select>
              <select
                value={userSort}
                onChange={(e) => setUserSort(e.target.value as 'recent' | 'docs')}
                aria-label="Urutkan pengguna"
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:border-[#0b5ed7] focus:outline-none"
              >
                <option value="recent">Urut: Terbaru Aktif</option>
                <option value="docs">Urut: Dokumen Terbanyak</option>
              </select>
              <button
                type="button"
                disabled={filteredUsers.length === 0}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Ekspor CSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200 text-slate-700">
                  <th className="py-2.5 px-3 text-left font-bold">Satuan Pendidikan</th>
                  <th className="py-2.5 px-3 text-left font-bold">Kepala Sekolah</th>
                  <th className="py-2.5 px-3 text-left font-bold">Guru / Pengguna</th>
                  <th className="py-2.5 px-3 text-left font-bold">Email Akun</th>
                  <th className="py-2.5 px-3 text-left font-bold">Jenjang & Mapel</th>
                  <th className="py-2.5 px-3 text-right font-bold">Dokumen</th>
                  <th className="py-2.5 px-3 text-right font-bold">Aktif Terakhir</th>
                  <th className="py-2.5 px-3 text-right font-bold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loadingStats ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      Memuat data pengguna...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      Tidak ada pengguna yang cocok dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.uid} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {u.satuanPendidikan || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{u.namaKepalaSekolah || '-'}</td>
                      <td className="py-2.5 px-3 text-slate-800">
                        {u.namaGuru || u.displayName || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 font-mono">{u.email || '-'}</td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {u.jenjang || '-'} · {u.mataPelajaran || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#0b5ed7]">
                        {u.documentCount}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-500 font-mono">
                        {formatDateId(u.updatedAt)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleInspectUser(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-[#0b5ed7] font-semibold transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: HARGA & PAKET */}
      {activeTab === 'pricing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSave('Pengaturan harga dan paket berhasil disimpan ke Cloud Firestore.');
            }}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl shadow-xs p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Pengaturan Harga & Paket Langganan
                </h2>
                <p className="text-xs text-slate-500">
                  Atur tarif paket Guru & Sekolah serta kuota penggunaan gratis.
                </p>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0b5ed7] hover:bg-[#0951bd] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-auto"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Simpan Harga
              </button>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftConfig.pricingEnabled}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, pricingEnabled: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-[#0b5ed7] focus:ring-[#0b5ed7]"
                />
                <span className="text-xs font-bold text-slate-900">
                  Aktifkan Tampilan Harga / Paket Berlangganan
                </span>
              </label>
              <p className="text-[11px] text-slate-600 pl-6">
                Jika aktif, informasi paket dan harga akan ditampilkan kepada pengguna di halaman Profil / Info Layanan.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="adm-free-quota" className="block text-xs font-semibold text-slate-700 mb-1">
                  Kuota Gratis (dokumen / bulan)
                </label>
                <input
                  id="adm-free-quota"
                  type="number"
                  min={0}
                  max={1000}
                  value={draftConfig.freeQuotaPerMonth}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      freeQuotaPerMonth: Math.max(0, Math.min(1000, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-mono tabular-nums text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="adm-wa" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nomor WhatsApp Pembayaran / Sales
                </label>
                <input
                  id="adm-wa"
                  type="text"
                  value={draftConfig.paymentContactWhatsapp}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, paymentContactWhatsapp: e.target.value })
                  }
                  placeholder="Contoh: 081234567890"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-mono tabular-nums text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="adm-pro-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Paket Personal / Guru
                </label>
                <input
                  id="adm-pro-name"
                  type="text"
                  value={draftConfig.planProName}
                  onChange={(e) => setDraftConfig({ ...draftConfig, planProName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="adm-pro-price" className="block text-xs font-semibold text-slate-700 mb-1">
                  Harga Paket Guru (Rp / bulan)
                </label>
                <input
                  id="adm-pro-price"
                  type="number"
                  min={0}
                  step={1000}
                  value={draftConfig.planProPrice}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      planProPrice: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-mono tabular-nums text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="adm-school-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Paket Sekolah / Instansi
                </label>
                <input
                  id="adm-school-name"
                  type="text"
                  value={draftConfig.planSchoolName}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, planSchoolName: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="adm-school-price" className="block text-xs font-semibold text-slate-700 mb-1">
                  Harga Paket Sekolah (Rp / bulan)
                </label>
                <input
                  id="adm-school-price"
                  type="number"
                  min={0}
                  step={1000}
                  value={draftConfig.planSchoolPrice}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      planSchoolPrice: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-mono tabular-nums text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="adm-pay-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                Instruksi Pembayaran / Rekening / QRIS
              </label>
              <textarea
                id="adm-pay-notes"
                rows={3}
                value={draftConfig.paymentInstructions}
                onChange={(e) =>
                  setDraftConfig({ ...draftConfig, paymentInstructions: e.target.value })
                }
                placeholder="Contoh: Transfer Bank BSI / BRI a.n. Afweb Teknologi, lalu kirim bukti ke WhatsApp admin."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
              />
            </div>
          </form>

          {/* Live Preview Pricing Cards */}
          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Pratinjau Tampilan Paket Harga
            </h3>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">Paket Gratis</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                  Dasar
                </span>
              </div>
              <p className="text-2xl font-extrabold font-mono text-slate-900">Rp0</p>
              <p className="text-xs text-slate-600">
                Hingga <strong>{draftConfig.freeQuotaPerMonth}</strong> dokumen perangkat ajar per bulan.
              </p>
            </div>

            <div className="bg-white border-2 border-[#0b5ed7] rounded-xl p-5 space-y-2 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">
                  {draftConfig.planProName || 'Guru Pro'}
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-[#0b5ed7]">
                  Populer
                </span>
              </div>
              <p className="text-2xl font-extrabold font-mono text-[#0b5ed7]">
                {formatRupiah(draftConfig.planProPrice)}
                <span className="text-xs font-normal text-slate-500"> / bulan</span>
              </p>
              <p className="text-xs text-slate-600">
                Cocok untuk guru aktif dengan akses penuh seluruh 8 menu & ekspor Word/PDF tanpa batas.
              </p>
            </div>

            <div className="bg-slate-900 text-white rounded-xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">
                  {draftConfig.planSchoolName || 'Sekolah / Instansi'}
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-400/20 text-amber-300">
                  Instansi
                </span>
              </div>
              <p className="text-2xl font-extrabold font-mono text-amber-300">
                {formatRupiah(draftConfig.planSchoolPrice)}
                <span className="text-xs font-normal text-slate-400"> / bulan</span>
              </p>
              <p className="text-xs text-slate-300">
                Lisensi multi-guru satu sekolah dengan dukungan teknis langsung dari {draftConfig.businessName}.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: AKSES ADMIN (ROLE MANAGEMENT) */}
      {activeTab === 'admins' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Daftar Administrator Aktif
                </h2>
                <p className="text-xs text-slate-500">
                  Hanya akun di daftar ini yang bisa membuka Dashboard Admin & mengubah pengaturan global.
                </p>
              </div>
              <button
                type="button"
                disabled={loadingAdmins}
                onClick={() => void fetchAdmins()}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer disabled:opacity-60"
                aria-label="Muat ulang daftar admin"
              >
                <RefreshCw className={`w-4 h-4 ${loadingAdmins ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {adminActionError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {adminActionError}
              </div>
            )}

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {/* Primary Creator Owner */}
              <div className="p-4 bg-slate-900 text-white flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="truncate">{CREATOR_ADMIN_EMAIL}</span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Pembuat Utama (Owner) · Tidak dapat dicabut
                  </p>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded bg-amber-400/20 text-amber-300 shrink-0">
                  Owner
                </span>
              </div>

              {loadingAdmins ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Memuat daftar admin tambahan...
                </div>
              ) : adminList.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Belum ada admin tambahan. Saat ini hanya Pembuat Utama yang memiliki akses.
                </div>
              ) : (
                adminList.map((adm) => (
                  <div key={adm.uid} className="p-4 bg-white flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{adm.email}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Ditambahkan oleh {adm.addedBy} · {formatDateId(adm.createdAt)}
                      </p>
                    </div>
                    {adm.email.toLowerCase() !== CREATOR_ADMIN_EMAIL.toLowerCase() && (
                      <button
                        type="button"
                        disabled={adminActionBusy}
                        onClick={() => void handleRemoveAdmin(adm)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Cabut
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl shadow-xs p-5 sm:p-6 space-y-4 self-start">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[#0b5ed7]" />
              <div>
                <h2 className="text-base font-bold text-slate-900">Tambah Admin Baru</h2>
                <p className="text-xs text-slate-500">
                  Pilih dari pengguna yang sudah pernah login ke aplikasi.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="adm-candidate" className="block text-xs font-semibold text-slate-700 mb-1">
                  Pilih Akun Pengguna Terdaftar
                </label>
                <select
                  id="adm-candidate"
                  value={selectedCandidateUid}
                  onChange={(e) => setSelectedCandidateUid(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                >
                  <option value="">-- Pilih akun pengguna --</option>
                  {adminCandidates.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.email} ({u.namaGuru || u.displayName || 'Tanpa Nama'})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                disabled={!selectedCandidateUid || adminActionBusy}
                onClick={() => void handleAddAdmin()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {adminActionBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-amber-300" />
                )}
                Jadikan Administrator
              </button>

              {adminCandidates.length === 0 && (
                <p className="text-[11px] text-slate-500">
                  Belum ada akun pengguna lain yang bisa dipromosikan. Minta rekan Anda login dengan Google terlebih dahulu.
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: PENGATURAN SISTEM */}
      {activeTab === 'settings' && (
        <section className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 sm:p-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSave('Pengaturan global aplikasi berhasil disimpan ke Cloud Firestore.');
            }}
            className="space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Pengaturan Global Aplikasi & Pengumuman
                </h2>
                <p className="text-xs text-slate-500">
                  Perubahan langsung diterapkan ke seluruh pengguna aplikasi.
                </p>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0b5ed7] hover:bg-[#0951bd] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-auto"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Simpan Pengaturan Global
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="adm-app-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Aplikasi
                </label>
                <input
                  id="adm-app-name"
                  type="text"
                  value={draftConfig.appName}
                  onChange={(e) => setDraftConfig({ ...draftConfig, appName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="adm-tagline" className="block text-xs font-semibold text-slate-700 mb-1">
                  Subjudul / Regulasi Kurikulum
                </label>
                <input
                  id="adm-tagline"
                  type="text"
                  value={draftConfig.tagline}
                  onChange={(e) => setDraftConfig({ ...draftConfig, tagline: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="adm-creator" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Pembuat
                </label>
                <input
                  id="adm-creator"
                  type="text"
                  value={draftConfig.creatorName}
                  onChange={(e) => setDraftConfig({ ...draftConfig, creatorName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="adm-business" className="block text-xs font-semibold text-slate-700 mb-1">
                  Badan Usaha / Pengembang
                </label>
                <input
                  id="adm-business"
                  type="text"
                  value={draftConfig.businessName}
                  onChange={(e) => setDraftConfig({ ...draftConfig, businessName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="adm-ta" className="block text-xs font-semibold text-slate-700 mb-1">
                  Tahun Ajaran Default
                </label>
                <input
                  id="adm-ta"
                  type="text"
                  value={draftConfig.defaultTahunAjaran}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, defaultTahunAjaran: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-mono tabular-nums text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="adm-sem" className="block text-xs font-semibold text-slate-700 mb-1">
                  Semester Default
                </label>
                <select
                  id="adm-sem"
                  value={draftConfig.defaultSemester}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      defaultSemester: e.target.value as 'Ganjil' | 'Genap',
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="adm-announcement" className="block text-xs font-semibold text-slate-700 mb-1">
                Banner Pengumuman Dashboard (Kosongkan jika tidak perlu)
              </label>
              <textarea
                id="adm-announcement"
                rows={2}
                value={draftConfig.announcementText}
                onChange={(e) =>
                  setDraftConfig({ ...draftConfig, announcementText: e.target.value })
                }
                placeholder="Contoh: Selamat datang di SiAjar AI versi Permendikdasmen No. 13 Tahun 2025..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
              />
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftConfig.maintenanceMode}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, maintenanceMode: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-[#0b5ed7] focus:ring-[#0b5ed7]"
                />
                <span className="text-xs font-bold text-slate-900">
                  Aktifkan Mode Pemeliharaan (Jeda fitur generate bagi non-admin & tampilkan pemberitahuan)
                </span>
              </label>

              {draftConfig.maintenanceMode && (
                <input
                  type="text"
                  value={draftConfig.maintenanceMessage}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, maintenanceMessage: e.target.value })
                  }
                  placeholder="Pesan pemeliharaan untuk pengguna..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              )}
            </div>
          </form>
        </section>
      )}

      {/* Modal Detail & Riwayat Dokumen Pengguna (Khusus Admin) */}
      {inspectedUser && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl max-h-[85vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-[10px] font-mono uppercase tracking-wider text-amber-300">
                  Inspeksi Admin (Hanya Baca)
                </p>
                <h3 className="text-sm sm:text-base font-bold truncate">
                  {inspectedUser.satuanPendidikan || inspectedUser.namaGuru || inspectedUser.email}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedUser(null)}
                aria-label="Tutup detail pengguna"
                className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div>
                  <span className="text-slate-500 block">Guru / Nama Akun</span>
                  <span className="font-bold text-slate-900">
                    {inspectedUser.namaGuru || inspectedUser.displayName || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Email Akun</span>
                  <span className="font-mono text-slate-800 break-all">
                    {inspectedUser.email || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Kepala Sekolah</span>
                  <span className="font-semibold text-slate-900">
                    {inspectedUser.namaKepalaSekolah || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Jenjang & Mapel</span>
                  <span className="font-semibold text-slate-900">
                    {inspectedUser.jenjang || '-'} · {inspectedUser.mataPelajaran || '-'}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    Dokumen Tersimpan ({inspectedDocs.length})
                  </h4>
                  <span className="text-[11px] font-mono text-slate-500">
                    Terakhir aktif: {formatDateId(inspectedUser.updatedAt)}
                  </span>
                </div>

                {loadingInspectedDocs ? (
                  <div className="py-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#0b5ed7]" />
                    Memuat riwayat dokumen akun...
                  </div>
                ) : inspectedError ? (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    {inspectedError}
                  </div>
                ) : inspectedDocs.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    Akun ini belum menyimpan dokumen di cloud.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                    {inspectedDocs.map((docItem) => (
                      <div
                        key={docItem.id}
                        className="p-3.5 bg-white flex items-center justify-between gap-3 hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {docItem.title}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {getMenuLabel(docItem.menuId)} · {docItem.formData.jenjang} ·{' '}
                            {formatDateId(docItem.updatedAt)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => downloadAsWordDoc(docItem.content, docItem.title)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Word
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
