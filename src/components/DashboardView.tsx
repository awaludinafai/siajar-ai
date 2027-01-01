import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Edit3,
  Eye,
  FileText,
  Filter,
  Layers,
  ListChecks,
  Megaphone,
  Save,
  Shield,
  SlidersHorizontal,
  Target,
} from 'lucide-react';
import {
  DEVICE_TYPES,
  GRADUATE_DIMENSIONS,
  JENJANG_OPTIONS,
  LEFT_MENUS,
  MODEL_PEMBELAJARAN_OPTIONS,
  SARANA_PRESETS,
} from '../data/curriculum';
import {
  AppGlobalConfig,
  DeviceTypeId,
  DimensionId,
  GeneratorFormData,
  JenjangId,
  MenuSectionId,
  SavedDocument,
} from '../types';

type DashboardConfigTab = 'jp' | 'dimensi' | 'komponen' | 'konteks';

interface DashboardViewProps {
  formData: GeneratorFormData;
  onChangeFormData: (next: GeneratorFormData) => void;
  onSaveProfileNow: () => Promise<void>;
  isSavingProfile: boolean;
  profileSavedNotice: boolean;
  profileSaveError?: string | null;
  savedDocuments: SavedDocument[];
  completedMenus: Record<MenuSectionId, boolean>;
  onSelectMenu: (menuId: MenuSectionId) => void;
  onOpenHistory: () => void;
  onOpenProfile: () => void;
  userEmail: string | null;
  userDisplayName: string | null;
  onOpenLogin: (mode?: 'user' | 'admin') => void;
  isAdmin: boolean;
  onOpenAdmin: () => void;
  appConfig: AppGlobalConfig;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  formData,
  onChangeFormData,
  onSaveProfileNow,
  isSavingProfile,
  profileSavedNotice,
  profileSaveError = null,
  savedDocuments,
  completedMenus,
  onSelectMenu,
  onOpenHistory,
  onOpenProfile,
  userEmail,
  userDisplayName,
  onOpenLogin,
  isAdmin,
  onOpenAdmin,
  appConfig,
}) => {
  const [editingIdentity, setEditingIdentity] = useState<boolean>(
    () => !formData.satuanPendidikan.trim()
  );
  const [activeConfigTab, setActiveConfigTab] = useState<DashboardConfigTab>('jp');
  const configSectionRef = useRef<HTMLElement | null>(null);

  const currentJenjang =
    JENJANG_OPTIONS.find((j) => j.id === formData.jenjang) || JENJANG_OPTIONS[2];
  const currentFase =
    currentJenjang.fases.find((f) => f.id === formData.fase) || currentJenjang.fases[0];
  const isPresetSubject = currentJenjang.subjects.includes(formData.mataPelajaran);
  const [useCustomSubject, setUseCustomSubject] = useState<boolean>(
    () => !isPresetSubject && formData.mataPelajaran !== ''
  );

  useEffect(() => {
    if (formData.mataPelajaran !== '') {
      setUseCustomSubject(!currentJenjang.subjects.includes(formData.mataPelajaran));
    }
  }, [formData.jenjang, formData.mataPelajaran, currentJenjang.subjects]);

  const mingguEfektif = Math.max(
    1,
    (formData.jumlahMingguSemester || 20) - (formData.mingguTidakEfektif || 0)
  );
  const totalJpEfektif = mingguEfektif * (formData.jpPerMinggu || 2);
  const totalMenitModul = Math.max(0, formData.alokasiJp ?? 0) * (formData.menitPerJp || 40);

  const handleJenjangChange = (jenjangId: JenjangId) => {
    const nextJenjang = JENJANG_OPTIONS.find((j) => j.id === jenjangId) || JENJANG_OPTIONS[0];
    const nextFase = nextJenjang.fases[0];
    setUseCustomSubject(false);
    onChangeFormData({
      ...formData,
      jenjang: jenjangId,
      fase: nextFase.id,
      kelas: nextFase.kelasOptions[0],
      menitPerJp: nextJenjang.defaultMenitPerJp,
      jpPerMinggu: nextJenjang.defaultJpPerMinggu,
      mataPelajaran: nextJenjang.subjects[0],
    });
  };

  const handleFaseChange = (faseId: string) => {
    const nextFase =
      currentJenjang.fases.find((f) => f.id === faseId) || currentJenjang.fases[0];
    onChangeFormData({
      ...formData,
      fase: nextFase.id,
      kelas: nextFase.kelasOptions[0],
    });
  };

  const toggleDimension = (id: DimensionId) => {
    const exists = formData.dimensiProfil.includes(id);
    const next = exists
      ? formData.dimensiProfil.filter((item) => item !== id)
      : [...formData.dimensiProfil, id];
    onChangeFormData({ ...formData, dimensiProfil: next });
  };

  const toggleDeviceType = (id: DeviceTypeId) => {
    const exists = formData.jenisPerangkat.includes(id);
    const next = exists
      ? formData.jenisPerangkat.filter((item) => item !== id)
      : [...formData.jenisPerangkat, id];
    onChangeFormData({ ...formData, jenisPerangkat: next });
  };

  const jumpToConfigTab = (tab: DashboardConfigTab) => {
    setActiveConfigTab(tab);
    configSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const activeDraftCount = Object.values(completedMenus).filter(Boolean).length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Global Announcement / Maintenance Banner from Admin */}
      {appConfig.maintenanceMode && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs sm:text-sm font-medium flex items-center justify-between gap-3"
        >
          <span>{appConfig.maintenanceMessage}</span>
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-3 py-1 rounded-md bg-amber-900 text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              Kelola di Admin
            </button>
          )}
        </div>
      )}

      {appConfig.announcementText.trim() && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-950 text-xs sm:text-sm flex items-start gap-2.5">
          <Megaphone className="w-4 h-4 text-[#0b5ed7] shrink-0 mt-0.5" />
          <div className="flex-1">{appConfig.announcementText}</div>
        </div>
      )}

      {/* Welcome Banner + Account Status */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1
            className="text-2xl sm:text-3xl font-bold text-slate-800 tracking-tight"
            style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
          >
            Selamat Datang, {formData.namaGuru.trim() || userDisplayName || 'Bapak/Ibu Guru'}!
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-600">
            <span>
              Di {appConfig.appName} —{' '}
              <strong className="font-semibold text-slate-800">
                {formData.satuanPendidikan.trim() || 'Satuan Pendidikan Belum Diatur'}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#0b5ed7] text-white text-xs font-semibold">
              <Calendar className="w-3.5 h-3.5" />
              TA {formData.tahunAjaran} · Semester {formData.semester}
            </span>
            {userEmail && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                <Cloud className="w-3.5 h-3.5" />
                Cloud: {userEmail}
              </span>
            )}
            {isAdmin ? (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-emerald-300" />
                Buka Panel Admin
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenLogin('admin')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                Login Admin Pembuat
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectMenu('modul_ajar')}
          className="self-start md:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0b5ed7] hover:bg-[#0951bd] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          Buat Modul Ajar
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* Filter & Pengaturan Konteks Kurikulum Lengkap */}
      <section className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <Filter className="w-4 h-4 text-[#0b5ed7]" />
            <span>Pengaturan Cepat Konteks Kurikulum, Mapel & Kelas</span>
          </div>
          <div className="flex items-center gap-2">
            {profileSaveError && (
              <span className="text-xs font-semibold text-rose-700">{profileSaveError}</span>
            )}
            {profileSavedNotice && !profileSaveError && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Perubahan tersimpan
              </span>
            )}
            <button
              type="button"
              disabled={isSavingProfile}
              onClick={onSaveProfileNow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b5ed7] hover:bg-[#0951bd] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {isSavingProfile ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div>
            <label htmlFor="dash-jenjang" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Jenjang
            </label>
            <select
              id="dash-jenjang"
              value={formData.jenjang}
              onChange={(e) => handleJenjangChange(e.target.value as JenjangId)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
            >
              {JENJANG_OPTIONS.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dash-fase" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Fase
            </label>
            <select
              id="dash-fase"
              value={currentFase.id}
              onChange={(e) => handleFaseChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
            >
              {currentJenjang.fases.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dash-kelas" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Kelas
            </label>
            <select
              id="dash-kelas"
              value={formData.kelas}
              onChange={(e) => onChangeFormData({ ...formData, kelas: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
            >
              {currentFase.kelasOptions.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 sm:col-span-1 lg:col-span-1">
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="dash-mapel" className="text-[11px] font-semibold text-slate-600">
                Mata Pelajaran
              </label>
              <button
                type="button"
                onClick={() => {
                  const next = !useCustomSubject;
                  setUseCustomSubject(next);
                  onChangeFormData({
                    ...formData,
                    mataPelajaran: next ? '' : currentJenjang.subjects[0],
                  });
                }}
                className="text-[10px] font-semibold text-[#0b5ed7] hover:underline cursor-pointer"
              >
                {useCustomSubject ? 'Daftar' : 'Ketik lain'}
              </button>
            </div>
            {useCustomSubject ? (
              <input
                id="dash-mapel"
                type="text"
                value={formData.mataPelajaran}
                onChange={(e) => onChangeFormData({ ...formData, mataPelajaran: e.target.value })}
                placeholder="Ketik nama mapel"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
              />
            ) : (
              <select
                id="dash-mapel"
                value={
                  currentJenjang.subjects.includes(formData.mataPelajaran)
                    ? formData.mataPelajaran
                    : currentJenjang.subjects[0]
                }
                onChange={(e) => onChangeFormData({ ...formData, mataPelajaran: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
              >
                {currentJenjang.subjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label htmlFor="dash-semester" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Semester
            </label>
            <select
              id="dash-semester"
              value={formData.semester}
              onChange={(e) =>
                onChangeFormData({
                  ...formData,
                  semester: e.target.value as 'Ganjil' | 'Genap',
                })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>

          <div>
            <label htmlFor="dash-ta" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Tahun Pelajaran
            </label>
            <input
              id="dash-ta"
              type="text"
              value={formData.tahunAjaran}
              onChange={(e) => onChangeFormData({ ...formData, tahunAjaran: e.target.value })}
              placeholder="2026/2027"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-800 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
            />
          </div>
        </div>
      </section>

      {/* KPI Metric Cards Grid — all clickable to inspect/edit directly */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={onOpenHistory}
          className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-5 flex items-center justify-between gap-4 text-left hover:border-blue-300 transition-colors cursor-pointer"
        >
          <div>
            <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">
              Dokumen Tersimpan
            </p>
            <p className="text-2xl font-bold text-[#0b5ed7] font-mono tabular-nums mt-1">
              {savedDocuments.length}
            </p>
            <p className="text-[11px] font-medium text-[#0b5ed7] mt-1">Kelola riwayat →</p>
          </div>
          <div className="w-11 h-11 rounded-full bg-blue-50 text-[#0b5ed7] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => jumpToConfigTab('komponen')}
          className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-5 flex items-center justify-between gap-4 text-left hover:border-emerald-300 transition-colors cursor-pointer"
        >
          <div>
            <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">
              Menu & Dokumen Terkait
            </p>
            <p className="text-2xl font-bold text-emerald-600 font-mono tabular-nums mt-1">
              {formData.jenisPerangkat.length} / {DEVICE_TYPES.length}
            </p>
            <p className="text-[11px] font-medium text-emerald-700 mt-1">Ubah komponen →</p>
          </div>
          <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => jumpToConfigTab('jp')}
          className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-5 flex items-center justify-between gap-4 text-left hover:border-amber-300 transition-colors cursor-pointer"
        >
          <div>
            <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">
              JP Efektif Semester
            </p>
            <p className="text-2xl font-bold text-amber-600 font-mono tabular-nums mt-1">
              {totalJpEfektif} JP
            </p>
            <p className="text-[11px] font-medium text-amber-700 mt-1">Ubah JP & minggu →</p>
          </div>
          <div className="w-11 h-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => jumpToConfigTab('dimensi')}
          className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-5 flex items-center justify-between gap-4 text-left hover:border-rose-300 transition-colors cursor-pointer"
        >
          <div>
            <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">
              Dimensi Profil Lulusan
            </p>
            <p className="text-2xl font-bold text-rose-600 font-mono tabular-nums mt-1">
              {formData.dimensiProfil.length} / 8
            </p>
            <p className="text-[11px] font-medium text-rose-700 mt-1">Pilih dimensi →</p>
          </div>
          <div className="w-11 h-11 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
        </button>
      </section>

      {/* Profil Satuan Pendidikan & Pengembang Card */}
      <section className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-5 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-[#0b5ed7]" />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Profil Satuan Pendidikan & Pengesahan Sekolah
              </h2>
              <p className="text-xs text-slate-500">
                Data ini otomatis terpasang di Kop Dokumen & Lembar Pengesahan Kepala Sekolah.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setEditingIdentity((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0b5ed7] bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
            >
              {editingIdentity ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Tutup Form Edit
                </>
              ) : (
                <>
                  <Edit3 className="w-3.5 h-3.5" />
                  Ubah Profil Sekolah
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenProfile}
              className="text-xs font-semibold text-slate-600 hover:text-[#0b5ed7] hover:underline cursor-pointer"
            >
              Profil Pembuat
            </button>
          </div>
        </div>

        {editingIdentity && (
          <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-200/80 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label htmlFor="dash-sekolah" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Nama Satuan Pendidikan
                </label>
                <input
                  id="dash-sekolah"
                  type="text"
                  value={formData.satuanPendidikan}
                  onChange={(e) =>
                    onChangeFormData({ ...formData, satuanPendidikan: e.target.value })
                  }
                  placeholder="Contoh: SMP Islam Al Amanah"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="dash-kepsek" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Nama Kepala Sekolah
                </label>
                <input
                  id="dash-kepsek"
                  type="text"
                  value={formData.namaKepalaSekolah}
                  onChange={(e) =>
                    onChangeFormData({ ...formData, namaKepalaSekolah: e.target.value })
                  }
                  placeholder="Contoh: Faatih Rijalul Haq, S.Pd."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="dash-nip-kepsek" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  NIP Kepala Sekolah
                </label>
                <input
                  id="dash-nip-kepsek"
                  type="text"
                  value={formData.nipKepalaSekolah}
                  onChange={(e) =>
                    onChangeFormData({ ...formData, nipKepalaSekolah: e.target.value })
                  }
                  placeholder="19750101 200501 1 001 / -"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono tabular-nums text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="dash-guru" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Nama Guru / Penyusun
                </label>
                <input
                  id="dash-guru"
                  type="text"
                  value={formData.namaGuru}
                  onChange={(e) =>
                    onChangeFormData({ ...formData, namaGuru: e.target.value })
                  }
                  placeholder="Contoh: Awaludin Fadilah, S.Pd."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="dash-nip-guru" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  NIP Guru (Opsional)
                </label>
                <input
                  id="dash-nip-guru"
                  type="text"
                  value={formData.nipGuru}
                  onChange={(e) =>
                    onChangeFormData({ ...formData, nipGuru: e.target.value })
                  }
                  placeholder="19900202 201903 1 002 / -"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono tabular-nums text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="dash-ttd-tgl" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Tempat & Tanggal Pengesahan
                </label>
                <input
                  id="dash-ttd-tgl"
                  type="text"
                  value={formData.tempatTanggalPengesahan}
                  onChange={(e) =>
                    onChangeFormData({
                      ...formData,
                      tempatTanggalPengesahan: e.target.value,
                    })
                  }
                  placeholder="Brebes, Juli 2026"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-blue-200/70">
              <span className="text-[11px] text-slate-600">
                {profileSaveError ? (
                  <span className="text-rose-700 font-medium">{profileSaveError}</span>
                ) : (
                  'Perubahan otomatis disimpan ke Cloud Firestore akun Anda.'
                )}
              </span>
              <button
                type="button"
                disabled={isSavingProfile}
                onClick={async () => {
                  await onSaveProfileNow();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0b5ed7] hover:bg-[#0951bd] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {isSavingProfile ? 'Menyimpan...' : 'Simpan Profil Sekolah'}
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Emblem Box */}
          <div className="lg:col-span-2 flex justify-start lg:justify-center">
            <div className="w-20 h-20 rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-[#0b5ed7] shadow-xs">
              <BookOpen className="w-8 h-8" />
              <span className="text-[10px] font-bold mt-1 text-slate-700 text-center px-1 leading-tight">
                {appConfig.appName}
              </span>
            </div>
          </div>

          {/* Left Info Column */}
          <div className="lg:col-span-5 grid grid-cols-[130px_1fr] gap-y-2.5 gap-x-2 text-xs sm:text-[13px]">
            <span className="text-slate-500">Satuan Pendidikan</span>
            <span className="font-bold text-slate-900">
              : {formData.satuanPendidikan.trim() || 'Belum diisi'}
            </span>

            <span className="text-slate-500">Kepala Sekolah</span>
            <span className="font-semibold text-slate-900">
              : {formData.namaKepalaSekolah.trim() || 'Belum diisi'}
              {formData.nipKepalaSekolah.trim() ? ` (NIP. ${formData.nipKepalaSekolah.trim()})` : ''}
            </span>

            <span className="text-slate-500">Penyusun / Guru</span>
            <span className="font-semibold text-slate-900">
              : {formData.namaGuru.trim() || 'Belum diisi'}
              {formData.nipGuru.trim() ? ` (NIP. ${formData.nipGuru.trim()})` : ''}
            </span>

            <span className="text-slate-500">Jenjang & Fase</span>
            <span className="text-slate-800">
              : {formData.jenjang} ({formData.fase}) — {formData.kelas}
            </span>

            <span className="text-slate-500">Mata Pelajaran</span>
            <span className="font-medium text-slate-900">: {formData.mataPelajaran || '-'}</span>
          </div>

          {/* Right Info Column */}
          <div className="lg:col-span-5 grid grid-cols-[130px_1fr] gap-y-2.5 gap-x-2 text-xs sm:text-[13px]">
            <span className="text-slate-500">Pembuat Aplikasi</span>
            <span className="font-bold text-slate-900">: {appConfig.creatorName}</span>

            <span className="text-slate-500">Badan Usaha</span>
            <span className="font-semibold text-[#0b5ed7]">: {appConfig.businessName}</span>

            <span className="text-slate-500">Semester / TA</span>
            <span className="text-slate-800 font-mono tabular-nums">
              : {formData.semester} / {formData.tahunAjaran}
            </span>

            <span className="text-slate-500">Alokasi Waktu</span>
            <span className="text-slate-800 font-mono tabular-nums">
              : {formData.alokasiJp} JP × {formData.menitPerJp} mnt ({mingguEfektif} mgg efektif)
            </span>

            <span className="text-slate-500">Draf Sesi Ini</span>
            <span className="text-slate-800 font-mono tabular-nums">
              : {activeDraftCount} dari {LEFT_MENUS.length} menu terisi
            </span>
          </div>
        </div>

        {/* Two Sub-cards matching Visi & Misi */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0b5ed7]">
              <Eye className="w-4 h-4" />
              <span>3 Prinsip Pembelajaran Mendalam</span>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80 text-xs sm:text-sm text-slate-700 leading-relaxed">
              Berkesadaran (Mindful), Bermakna (Meaningful), dan Menggembirakan (Joyful) terintegrasi otomatis di seluruh Modul Ajar dan Perangkat Ajar.
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
              <Target className="w-4 h-4" />
              <span>3 Pengalaman Belajar Inti</span>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80 text-xs sm:text-sm text-slate-700 leading-relaxed">
              Memahami (konstruksi konsep), Mengaplikasi (konteks nyata & kearifan lokal), serta Merefleksi (evaluasi proses belajar & diferensiasi).
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Configuration Panel: JP, 8 Dimensi, Dokumen Terkait, Konteks */}
      <section
        ref={configSectionRef}
        className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-5 h-5 text-[#0b5ed7]" />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Pengaturan JP, Dimensi Profil Lulusan & Komponen Dokumen
              </h2>
              <p className="text-xs text-slate-500">
                Ubah konfigurasi langsung di sini — perubahan langsung diterapkan ke semua menu generator.
              </p>
            </div>
          </div>
        </div>

        {/* Config Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'jp', label: 'Alokasi JP & Kalender' },
              { id: 'dimensi', label: `Dimensi Profil (${formData.dimensiProfil.length}/8)` },
              { id: 'komponen', label: `Dokumen Terkait (${formData.jenisPerangkat.length}/5)` },
              { id: 'konteks', label: 'Sarana & Kearifan Lokal' },
            ] as { id: DashboardConfigTab; label: string }[]
          ).map((tab) => {
            const active = activeConfigTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveConfigTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0b5ed7] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: JP & Kalender */}
        {activeConfigTab === 'jp' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div>
                <label htmlFor="cfg-jp-minggu" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  JP per Minggu
                </label>
                <input
                  id="cfg-jp-minggu"
                  type="number"
                  min={1}
                  max={40}
                  value={formData.jpPerMinggu}
                  onChange={(e) =>
                    onChangeFormData({
                      ...formData,
                      jpPerMinggu: Math.min(40, Math.max(1, Number(e.target.value) || 2)),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono tabular-nums text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="cfg-jml-minggu" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Jml Minggu Semester
                </label>
                <input
                  id="cfg-jml-minggu"
                  type="number"
                  min={10}
                  max={30}
                  value={formData.jumlahMingguSemester}
                  onChange={(e) =>
                    onChangeFormData({
                      ...formData,
                      jumlahMingguSemester: Math.min(30, Math.max(10, Number(e.target.value) || 20)),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono tabular-nums text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="cfg-tdk-efektif" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Minggu Tidak Efektif
                </label>
                <input
                  id="cfg-tdk-efektif"
                  type="number"
                  min={0}
                  max={15}
                  value={formData.mingguTidakEfektif}
                  onChange={(e) =>
                    onChangeFormData({
                      ...formData,
                      mingguTidakEfektif: Math.min(15, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono tabular-nums text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="cfg-alokasi-jp" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Alokasi Modul (JP)
                </label>
                <input
                  id="cfg-alokasi-jp"
                  type="number"
                  min={0}
                  max={100}
                  value={formData.alokasiJp}
                  onChange={(e) => {
                    const parsed = e.target.value === '' ? 0 : Number(e.target.value);
                    onChangeFormData({
                      ...formData,
                      alokasiJp: Number.isFinite(parsed) ? Math.min(100, Math.max(0, parsed)) : 0,
                    });
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono tabular-nums text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="cfg-menit-jp" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Menit per JP
                </label>
                <input
                  id="cfg-menit-jp"
                  type="number"
                  min={15}
                  max={120}
                  step={5}
                  value={formData.menitPerJp}
                  onChange={(e) =>
                    onChangeFormData({
                      ...formData,
                      menitPerJp: Math.min(120, Math.max(15, Number(e.target.value) || 40)),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono tabular-nums text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label htmlFor="cfg-ket-tdk-efektif" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Keterangan Minggu Tidak Efektif
                </label>
                <input
                  id="cfg-ket-tdk-efektif"
                  type="text"
                  value={formData.keteranganMingguTidakEfektif}
                  onChange={(e) =>
                    onChangeFormData({
                      ...formData,
                      keteranganMingguTidakEfektif: e.target.value,
                    })
                  }
                  placeholder="MPLS, ASTS, ASAS, Libur Semester..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="cfg-model-belajar" className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Model Pembelajaran Default (Modul Ajar)
                </label>
                <select
                  id="cfg-model-belajar"
                  value={formData.modelPembelajaran}
                  onChange={(e) =>
                    onChangeFormData({ ...formData, modelPembelajaran: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                >
                  {MODEL_PEMBELAJARAN_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-xs text-amber-900 font-mono tabular-nums flex flex-wrap items-center justify-between gap-2">
              <span>
                Perhitungan Efektif: {mingguEfektif} minggu × {formData.jpPerMinggu} JP ={' '}
                <strong>{totalJpEfektif} JP/semester</strong>
              </span>
              <span>
                {formData.alokasiJp === 0 ? (
                  <>
                    Durasi Modul: <strong>0 JP (Fleksibel / Dikosongkan)</strong>
                  </>
                ) : (
                  <>
                    Durasi Modul: {formData.alokasiJp} JP × {formData.menitPerJp} menit ={' '}
                    <strong>{totalMenitModul} menit</strong>
                  </>
                )}
              </span>
            </div>
          </div>
        )}

        {/* Tab 2: 8 Dimensi Profil Lulusan */}
        {activeConfigTab === 'dimensi' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-600">
                Pilih dimensi target yang diintegrasikan pada Modul Ajar, ATP, dan Proyek Kokurikuler:
              </p>
              <button
                type="button"
                onClick={() =>
                  onChangeFormData({
                    ...formData,
                    dimensiProfil:
                      formData.dimensiProfil.length === GRADUATE_DIMENSIONS.length
                        ? ['penalaran_kritis', 'kreativitas']
                        : GRADUATE_DIMENSIONS.map((d) => d.id),
                  })
                }
                className="text-xs font-semibold text-[#0b5ed7] hover:underline cursor-pointer shrink-0"
              >
                {formData.dimensiProfil.length === GRADUATE_DIMENSIONS.length
                  ? 'Reset ke minimal'
                  : 'Pilih semua 8 dimensi'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {GRADUATE_DIMENSIONS.map((dim) => {
                const checked = formData.dimensiProfil.includes(dim.id);
                return (
                  <label
                    key={dim.id}
                    className={`flex items-start gap-2.5 p-3 rounded-lg border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-blue-50/70 border-[#0b5ed7] text-slate-900 font-semibold'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDimension(dim.id)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0b5ed7] focus:ring-[#0b5ed7] shrink-0"
                    />
                    <span className="leading-snug">{dim.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 3: Komponen Dokumen Terkait */}
        {activeConfigTab === 'komponen' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-600">
              Centang komponen perangkat ajar terpadu yang ingin dihasilkan pada menu{' '}
              <strong>Perangkat Ajar</strong>:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {DEVICE_TYPES.map((device) => {
                const checked = formData.jenisPerangkat.includes(device.id);
                return (
                  <label
                    key={device.id}
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-emerald-50/60 border-emerald-500'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDeviceType(device.id)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">{device.label}</div>
                      <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                        {device.shortDesc}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 4: Kontekstualisasi & Sarana */}
        {activeConfigTab === 'konteks' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="cfg-sarana" className="block text-xs font-semibold text-slate-700">
                Ketersediaan Sarana & Prasarana
              </label>
              <select
                aria-label="Pilih preset sarana"
                value={
                  SARANA_PRESETS.includes(formData.kondisiSarana) ? formData.kondisiSarana : 'custom'
                }
                onChange={(e) => {
                  if (e.target.value !== 'custom') {
                    onChangeFormData({ ...formData, kondisiSarana: e.target.value });
                  }
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
              >
                {SARANA_PRESETS.map((preset, idx) => (
                  <option key={idx} value={preset}>
                    {idx === 0
                      ? 'Tanpa Proyektor / Internet Terbatas (Unplugged)'
                      : idx === 1
                      ? 'Kelas Standar + Proyektor & Wi-Fi'
                      : idx === 2
                      ? 'Lab Komputer / Kelas Digital (1:1)'
                      : 'Luar Ruang & Alat Peraga Sederhana'}
                  </option>
                ))}
                <option value="custom">Tulis kondisi sarana khusus...</option>
              </select>
              <textarea
                id="cfg-sarana"
                rows={3}
                value={formData.kondisiSarana}
                onChange={(e) =>
                  onChangeFormData({ ...formData, kondisiSarana: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
              />
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="cfg-kearifan" className="block text-xs font-semibold text-slate-700 mb-1">
                  Kearifan Lokal / Konteks Daerah
                </label>
                <input
                  id="cfg-kearifan"
                  type="text"
                  value={formData.kearifanLokal}
                  onChange={(e) =>
                    onChangeFormData({ ...formData, kearifanLokal: e.target.value })
                  }
                  placeholder="Misal: Pertanian bawang merah, budaya pesisir, pasar desa..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>

              <div>
                <label htmlFor="cfg-siswa" className="block text-xs font-semibold text-slate-700 mb-1">
                  Karakteristik Peserta Didik
                </label>
                <textarea
                  id="cfg-siswa"
                  rows={2}
                  value={formData.karakteristikSiswa}
                  onChange={(e) =>
                    onChangeFormData({ ...formData, karakteristikSiswa: e.target.value })
                  }
                  placeholder="Misal: Gaya belajar visual-kinestetik, perlu scaffolding literasi..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0b5ed7] focus:outline-none focus:ring-1 focus:ring-[#0b5ed7]"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Tabel Rekapitulasi 8 Menu Perangkat Kurikulum */}
      <section className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ListChecks className="w-5 h-5 text-[#0b5ed7]" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Tabel Rekapitulasi Menu Perangkat Kurikulum
            </h2>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {LEFT_MENUS.length} Modul Generator
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-slate-700">
                <th className="py-3 px-3 text-left font-bold w-12">No</th>
                <th className="py-3 px-3 text-left font-bold">Nama Menu Dokumen</th>
                <th className="py-3 px-3 text-left font-bold">Deskripsi Output</th>
                <th className="py-3 px-3 text-center font-bold whitespace-nowrap">Status Draf</th>
                <th className="py-3 px-3 text-right font-bold whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {LEFT_MENUS.map((menu, index) => {
                const hasDraft = completedMenus[menu.id];
                return (
                  <tr key={menu.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-500">
                      {index + 1}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900 whitespace-nowrap">
                      {menu.label}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{menu.description}</td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          hasDraft ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {hasDraft ? 'Tersedia Draf' : 'Belum Dibuat'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectMenu(menu.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-[#0b5ed7] bg-blue-50 hover:bg-blue-100 rounded-md transition-colors cursor-pointer"
                      >
                        {hasDraft ? 'Buka Draf' : 'Buat Dokumen'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
