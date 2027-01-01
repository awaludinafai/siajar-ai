import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { DashboardView } from './components/DashboardView';
import { DocumentWorkspace } from './components/DocumentWorkspace';
import { GeneratorSidebar } from './components/GeneratorSidebar';
import { LeftMenuSidebar, SidebarActiveItem } from './components/LeftMenuSidebar';
import { LoginModal, LoginMode } from './components/LoginModal';
import { TopBar } from './components/TopBar';
import { DEFAULT_FORM_DATA, getMenuLabel } from './data/curriculum';
import {
  auth,
  checkIsUserAdmin,
  classifyAuthError,
  clearPendingLoginMode,
  consumeGoogleRedirectResult,
  CREATOR_ADMIN_EMAIL,
  DEFAULT_APP_CONFIG,
  deleteUserDocument,
  getPendingLoginMode,
  loadGlobalAppConfig,
  loadUserDocuments,
  loadUserProfile,
  saveGlobalAppConfig,
  saveUserDocument,
  saveUserProfile,
  signInWithGooglePopup,
  signInWithGoogleRedirect,
  signOutFirebase,
  USE_REDIRECT_AUTH,
} from './firebase';
import { AppGlobalConfig, GeneratorFormData, MenuSectionId, SavedDocument } from './types';
import { downloadAsWordDoc } from './utils/exportDoc';
import { cleanMarkdownForPlainText } from './utils/formatMarkdown';

const AdminPanelView = lazy(() =>
  import('./components/AdminPanelView').then((m) => ({ default: m.AdminPanelView }))
);
const CreatorProfileView = lazy(() =>
  import('./components/CreatorProfileView').then((m) => ({ default: m.CreatorProfileView }))
);
const CurriculumGuideView = lazy(() =>
  import('./components/CurriculumGuideView').then((m) => ({ default: m.CurriculumGuideView }))
);
const HistoryView = lazy(() =>
  import('./components/HistoryView').then((m) => ({ default: m.HistoryView }))
);

const LEGACY_HISTORY_KEY = 'siajar_ai_history_v1';
const LEGACY_PROFILE_KEY = 'siajar_ai_school_profile_v1';
const LEGACY_GUEST_HISTORY_KEY = 'siajar_ai_history_guest_v2';
const LEGACY_GUEST_PROFILE_KEY = 'siajar_ai_profile_guest_v2';
const LEGACY_GUEST_MODE_KEY = 'siajar_ai_guest_mode_v1';
const APP_CONFIG_CACHE_KEY = 'siajar_ai_app_config_cache_v1';

function getHistoryStorageKey(uid: string): string {
  return `siajar_ai_history_u_${uid}`;
}

function getProfileStorageKey(uid: string): string {
  return `siajar_ai_profile_u_${uid}`;
}

function loadCachedAppConfig(): AppGlobalConfig {
  try {
    const raw = localStorage.getItem(APP_CONFIG_CACHE_KEY);
    if (!raw) return DEFAULT_APP_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AppGlobalConfig>;
    return { ...DEFAULT_APP_CONFIG, ...parsed };
  } catch {
    return DEFAULT_APP_CONFIG;
  }
}

function persistCachedAppConfig(cfg: AppGlobalConfig) {
  try {
    localStorage.setItem(APP_CONFIG_CACHE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors silently
  }
}

function loadLocalProfileFor(ownerKey: string): GeneratorFormData {
  try {
    const raw = localStorage.getItem(getProfileStorageKey(ownerKey));
    if (!raw) return DEFAULT_FORM_DATA;
    const parsed = JSON.parse(raw) as Partial<GeneratorFormData>;
    return {
      ...DEFAULT_FORM_DATA,
      ...parsed,
    };
  } catch {
    return DEFAULT_FORM_DATA;
  }
}

function extractProfileFields(data: GeneratorFormData): Partial<GeneratorFormData> {
  return {
    satuanPendidikan: data.satuanPendidikan,
    namaGuru: data.namaGuru,
    nipGuru: data.nipGuru,
    namaKepalaSekolah: data.namaKepalaSekolah,
    nipKepalaSekolah: data.nipKepalaSekolah,
    tempatTanggalPengesahan: data.tempatTanggalPengesahan,
    jenjang: data.jenjang,
    fase: data.fase,
    programKeahlian: data.programKeahlian,
    kekhususanSlb: data.kekhususanSlb,
    mataPelajaran: data.mataPelajaran,
    kelas: data.kelas,
    semester: data.semester,
    tahunAjaran: data.tahunAjaran,
    alokasiJp: data.alokasiJp,
    menitPerJp: data.menitPerJp,
    jpPerMinggu: data.jpPerMinggu,
    jumlahMingguSemester: data.jumlahMingguSemester,
    mingguTidakEfektif: data.mingguTidakEfektif,
    keteranganMingguTidakEfektif: data.keteranganMingguTidakEfektif,
    modelPembelajaran: data.modelPembelajaran,
    jenisPerangkat: data.jenisPerangkat,
    dimensiProfil: data.dimensiProfil,
    kondisiSarana: data.kondisiSarana,
    kearifanLokal: data.kearifanLokal,
    karakteristikSiswa: data.karakteristikSiswa,
  };
}

function persistLocalFormData(ownerKey: string, data: GeneratorFormData) {
  if (!ownerKey || ownerKey === 'init') return;
  try {
    localStorage.setItem(getProfileStorageKey(ownerKey), JSON.stringify(extractProfileFields(data)));
  } catch {
    // Ignore storage quota errors silently
  }
}

type MainViewMode = 'dashboard' | 'generator' | 'riwayat' | 'panduan' | 'profil' | 'admin';

interface MenuDraftState {
  content: string;
  docId: string | null;
}

const INITIAL_DRAFTS: Record<MenuSectionId, MenuDraftState> = {
  perangkat_ajar: { content: '', docId: null },
  analisis_alokasi_waktu: { content: '', docId: null },
  capaian_pembelajaran: { content: '', docId: null },
  alur_tujuan_pembelajaran: { content: '', docId: null },
  program_semester: { content: '', docId: null },
  program_tahunan: { content: '', docId: null },
  modul_ajar: { content: '', docId: null },
  materi_pembelajaran: { content: '', docId: null },
};

function extractDocumentTitle(
  markdown: string,
  formData: GeneratorFormData,
  menuId: MenuSectionId
): string {
  const match = markdown.match(/^#\s+(.+)$/m);
  if (match && match[1]) {
    return match[1].replace(/[*_`]/g, '').trim().slice(0, 120);
  }
  return `${getMenuLabel(menuId)} · ${formData.mataPelajaran} — ${formData.kelas}`;
}

function loadSavedDocumentsFor(ownerKey: string): SavedDocument[] {
  if (!ownerKey || ownerKey === 'init') return [];
  try {
    const raw = localStorage.getItem(getHistoryStorageKey(ownerKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<MainViewMode>('dashboard');
  const [activeMenu, setActiveMenu] = useState<MenuSectionId>('perangkat_ajar');
  const [formData, setFormData] = useState<GeneratorFormData>(() => DEFAULT_FORM_DATA);
  const [draftsByMenu, setDraftsByMenu] =
    useState<Record<MenuSectionId, MenuDraftState>>(INITIAL_DRAFTS);
  const [savedState, setSavedState] = useState<{ ownerKey: string; items: SavedDocument[] }>({
    ownerKey: 'init',
    items: [],
  });
  const savedDocuments = savedState.items;
  const setSavedDocuments = (
    updater: SavedDocument[] | ((prev: SavedDocument[]) => SavedDocument[])
  ) => {
    setSavedState((curr) => ({
      ...curr,
      items: typeof updater === 'function' ? updater(curr.items) : updater,
    }));
  };

  const [showFormPanel, setShowFormPanel] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeOwnerKey, setActiveOwnerKey] = useState<string>('init');
  const [isAdmin, setIsAdmin] = useState(false);
  const [appConfig, setAppConfig] = useState<AppGlobalConfig>(() => loadCachedAppConfig());
  const [authReady, setAuthReady] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginModalMode, setLoginModalMode] = useState<LoginMode>('user');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginErrorCode, setLoginErrorCode] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSavedNotice, setProfileSavedNotice] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const cloudHydratedRef = useRef(false);
  const lastSyncedProfileJsonRef = useRef<string>('');
  const loginInFlightRef = useRef(false);
  const loginAttemptIdRef = useRef(0);
  const loginModalModeRef = useRef<LoginMode>('user');
  loginModalModeRef.current = loginModalMode;

  const activeDraft = draftsByMenu[activeMenu];
  const content = activeDraft.content;
  const activeDocId = activeDraft.docId;

  const completedMenus = useMemo(() => {
    return {
      perangkat_ajar: Boolean(draftsByMenu.perangkat_ajar.content.trim()),
      analisis_alokasi_waktu: Boolean(draftsByMenu.analisis_alokasi_waktu.content.trim()),
      capaian_pembelajaran: Boolean(draftsByMenu.capaian_pembelajaran.content.trim()),
      alur_tujuan_pembelajaran: Boolean(draftsByMenu.alur_tujuan_pembelajaran.content.trim()),
      program_semester: Boolean(draftsByMenu.program_semester.content.trim()),
      program_tahunan: Boolean(draftsByMenu.program_tahunan.content.trim()),
      modul_ajar: Boolean(draftsByMenu.modul_ajar.content.trim()),
      materi_pembelajaran: Boolean(draftsByMenu.materi_pembelajaran.content.trim()),
    };
  }, [draftsByMenu]);

  // Clear legacy un-scoped & guest localStorage keys once & refresh global app config
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_HISTORY_KEY);
      localStorage.removeItem(LEGACY_PROFILE_KEY);
      localStorage.removeItem(LEGACY_GUEST_HISTORY_KEY);
      localStorage.removeItem(LEGACY_GUEST_PROFILE_KEY);
      sessionStorage.removeItem(LEGACY_GUEST_MODE_KEY);
    } catch {
      // Ignore storage access errors
    }
    void loadGlobalAppConfig().then((cfg) => {
      setAppConfig(cfg);
      persistCachedAppConfig(cfg);
    });
  }, []);

  // Keep browser tab title synced with Admin-configured app name
  useEffect(() => {
    const titleName = appConfig.appName.trim() || 'SiAjar AI';
    document.title = `${titleName} — Generator Perangkat Ajar & Bahan Pembelajaran Kurikulum Nasional`;
  }, [appConfig.appName]);

  // Handle Google redirect sign-in result on standalone production domain
  useEffect(() => {
    if (!USE_REDIRECT_AUTH) return;
    let isMounted = true;
    void consumeGoogleRedirectResult()
      .then(async ({ user, pendingMode }) => {
        if (!isMounted || !user) return;
        if (pendingMode === 'admin') {
          const adminOk = await checkIsUserAdmin(user);
          if (!isMounted) return;
          setIsAdmin(adminOk);
          if (adminOk) {
            setLoginError(null);
            setLoginErrorCode(null);
            setLoginModalOpen(false);
            setActiveView('admin');
          } else {
            setLoginModalMode('admin');
            setLoginModalOpen(true);
            setLoginError(
              `Akun ${user.email || ''} berhasil login sebagai pengguna biasa, namun bukan akun Admin Pembuat (awaludinfadilah309@gmail.com).`
            );
          }
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        clearPendingLoginMode();
        const detail = classifyAuthError(err);
        setLoginError(detail.message);
        setLoginErrorCode(detail.code);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Auth listener & strictly isolated per-UID Cloud hydration
  useEffect(() => {
    let isMounted = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!isMounted) return;
      setCurrentUser(user);
      setAuthReady(true);

      if (!user) {
        setIsAdmin(false);
        setActiveOwnerKey('init');
        cloudHydratedRef.current = false;
        lastSyncedProfileJsonRef.current = '';
        setDraftsByMenu(INITIAL_DRAFTS);
        setFormData(DEFAULT_FORM_DATA);
        setSavedState({ ownerKey: 'init', items: [] });
        setActiveView('dashboard');
        setLoginModalMode('user');
        setLoginModalOpen(true);
        return;
      }

      const uid = user.uid;
      const pendingMode = getPendingLoginMode();
      setLoginError(null);
      setLoginErrorCode(null);
      // If popup handshake stalled but Firebase actually signed the user in, release modal immediately
      if (loginModalModeRef.current === 'user' && pendingMode !== 'admin') {
        loginInFlightRef.current = false;
        setLoginModalOpen(false);
      } else if (
        user.emailVerified &&
        user.email?.toLowerCase() === CREATOR_ADMIN_EMAIL.toLowerCase()
      ) {
        clearPendingLoginMode();
        loginInFlightRef.current = false;
        setIsAdmin(true);
        setLoginModalOpen(false);
        setActiveView('admin');
      }
      setActiveOwnerKey(uid);
      cloudHydratedRef.current = false;

      // Immediately isolate in-memory state to THIS user's own local cache while cloud loads
      setDraftsByMenu(INITIAL_DRAFTS);
      const cachedProfile = loadLocalProfileFor(uid);
      setFormData(cachedProfile);
      setSavedState({ ownerKey: uid, items: loadSavedDocumentsFor(uid) });

      try {
        // Run admin check, profile, and documents independently so one failure never blocks user registration
        const [adminResult, profileResult, docsResult] = await Promise.allSettled([
          checkIsUserAdmin(user),
          loadUserProfile(user),
          loadUserDocuments(uid),
        ]);

        if (!isMounted || auth.currentUser?.uid !== uid) return;

        const adminStatus = adminResult.status === 'fulfilled' ? adminResult.value : false;
        setIsAdmin(adminStatus);

        const profileRes = profileResult.status === 'fulfilled' ? profileResult.value : null;
        const profileReadFailed = profileResult.status === 'rejected';
        const cloudDocs = docsResult.status === 'fulfilled' ? docsResult.value : null;

        if (profileRes) {
          const merged: GeneratorFormData = {
            ...DEFAULT_FORM_DATA,
            ...profileRes.formPatch,
            namaGuru:
              profileRes.formPatch.namaGuru?.trim() ||
              user.displayName ||
              '',
          };
          lastSyncedProfileJsonRef.current = JSON.stringify(extractProfileFields(merged));
          persistLocalFormData(uid, merged);
          setFormData(merged);

          // Backfill email or displayName if missing on existing record so it appears cleanly in Admin Panel
          const needsIdentityBackfill =
            (!profileRes.email && Boolean(user.email)) ||
            (!profileRes.displayName && Boolean(user.displayName || merged.namaGuru));
          if (needsIdentityBackfill) {
            try {
              await saveUserProfile(user, merged);
              setProfileSaveError(null);
            } catch (err) {
              console.error('Auto-backfill profil pengguna gagal:', err);
            }
          }
        } else {
          const initialized: GeneratorFormData = {
            ...cachedProfile,
            tahunAjaran:
              cachedProfile.tahunAjaran ||
              appConfig.defaultTahunAjaran ||
              DEFAULT_FORM_DATA.tahunAjaran,
            semester:
              cachedProfile.semester ||
              appConfig.defaultSemester ||
              DEFAULT_FORM_DATA.semester,
            namaGuru: cachedProfile.namaGuru?.trim() || user.displayName || '',
          };
          persistLocalFormData(uid, initialized);
          setFormData(initialized);

          // Only attempt auto-registration create when we didn't get a hard read error on an existing doc,
          // and still attempt registration so every Google login appears in Admin Panel.
          try {
            await saveUserProfile(user, initialized);
            lastSyncedProfileJsonRef.current = JSON.stringify(extractProfileFields(initialized));
            setProfileSaveError(null);
          } catch (err) {
            lastSyncedProfileJsonRef.current = '';
            const rawMsg = err instanceof Error ? err.message : String(err);
            console.error('Registrasi otomatis akun ke Firestore gagal:', rawMsg);
            if (rawMsg.includes('permission') || rawMsg.includes('Missing or insufficient')) {
              setProfileSaveError(
                'Akun belum tercatat di Cloud karena izin Firestore ditolak. Pastikan firestore.rules sudah di-Publish di proyek siajar-ai.'
              );
            } else if (!profileReadFailed) {
              setProfileSaveError('Gagal mendaftarkan akun ke Cloud Firestore. Coba klik Simpan Pengaturan.');
            }
          }
        }

        // Authoritative cloud list strictly owned by THIS uid (never merge guest/other-account local docs)
        if (cloudDocs !== null) {
          setSavedState({ ownerKey: uid, items: cloudDocs });
        }
        cloudHydratedRef.current = true;
      } catch {
        if (isMounted && auth.currentUser?.uid === uid) {
          cloudHydratedRef.current = true;
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Debounced persist of documents strictly scoped to matching ownerKey
  useEffect(() => {
    if (!activeOwnerKey || activeOwnerKey === 'init') return;
    if (savedState.ownerKey !== activeOwnerKey) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          getHistoryStorageKey(activeOwnerKey),
          JSON.stringify(savedState.items)
        );
      } catch {
        // Ignore storage quota errors silently
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [activeOwnerKey, savedState]);

  // Persist form settings to owner-scoped localStorage (debounced)
  useEffect(() => {
    if (!activeOwnerKey || activeOwnerKey === 'init') return;
    const timer = window.setTimeout(() => {
      persistLocalFormData(activeOwnerKey, formData);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [activeOwnerKey, formData]);

  // Debounced sync of settings/profile to Firestore when changed (skip no-op writes)
  useEffect(() => {
    if (!authReady || !currentUser || !cloudHydratedRef.current) return;
    const nextJson = JSON.stringify(extractProfileFields(formData));
    if (nextJson === lastSyncedProfileJsonRef.current) return;
    const timer = window.setTimeout(() => {
      lastSyncedProfileJsonRef.current = nextJson;
      void saveUserProfile(currentUser, formData).catch(() => {});
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [authReady, currentUser, formData]);

  const openLoginWithMode = (mode: LoginMode = 'user') => {
    setLoginError(null);
    setLoginErrorCode(null);
    setLoginModalMode(mode);
    setLoginModalOpen(true);
  };

  const handleCancelLogin = () => {
    loginAttemptIdRef.current += 1;
    loginInFlightRef.current = false;
    setLoginError(null);
    setLoginErrorCode(null);
  };

  const handleGoogleLogin = async (mode: LoginMode) => {
    if (loginInFlightRef.current) return;
    // Fast-path: synchronous check only so we never break the browser's user-gesture token before signInWithPopup
    if (
      mode === 'admin' &&
      auth.currentUser?.emailVerified &&
      (isAdmin ||
        auth.currentUser.email?.toLowerCase() === CREATOR_ADMIN_EMAIL.toLowerCase())
    ) {
      setIsAdmin(true);
      setLoginError(null);
      setLoginErrorCode(null);
      setLoginModalOpen(false);
      setActiveView('admin');
      return;
    }

    loginInFlightRef.current = true;
    const attemptId = ++loginAttemptIdRef.current;
    setLoginError(null);
    setLoginErrorCode(null);
    try {
      if (USE_REDIRECT_AUTH) {
        await signInWithGoogleRedirect(mode);
        return;
      }
      const user = await signInWithGooglePopup();
      if (attemptId !== loginAttemptIdRef.current) return;

      const adminOk = await checkIsUserAdmin(user);
      if (attemptId !== loginAttemptIdRef.current) return;
      setIsAdmin(adminOk);

      if (mode === 'admin') {
        if (adminOk) {
          setLoginModalOpen(false);
          setActiveView('admin');
        } else {
          setLoginError(
            `Akun ${user.email || ''} berhasil login sebagai pengguna biasa, namun bukan akun Admin Pembuat (awaludinfadilah309@gmail.com).`
          );
        }
        return;
      }

      setLoginModalOpen(false);
    } catch (err) {
      if (attemptId !== loginAttemptIdRef.current) return;
      const detail = classifyAuthError(err);
      setLoginError(detail.message);
      setLoginErrorCode(detail.code);
    } finally {
      if (attemptId === loginAttemptIdRef.current) {
        loginInFlightRef.current = false;
      }
    }
  };

  const handleLogout = async () => {
    if (isGenerating || isRefining) return;
    // Halt cloud sync immediately so wiping local formData never overwrites the user's cloud profile
    cloudHydratedRef.current = false;
    lastSyncedProfileJsonRef.current = '';
    setDraftsByMenu(INITIAL_DRAFTS);
    setSavedState({ ownerKey: 'init', items: [] });
    setFormData(DEFAULT_FORM_DATA);
    setActiveOwnerKey('init');
    setProfileSaveError(null);
    setIsAdmin(false);
    setActiveView('dashboard');
    await signOutFirebase();
    setLoginModalMode('user');
    setLoginModalOpen(true);
  };

  const handleSaveProfileNow = async () => {
    setIsSavingProfile(true);
    setProfileSaveError(null);
    try {
      if (activeOwnerKey && activeOwnerKey !== 'init') {
        persistLocalFormData(activeOwnerKey, formData);
      }
      if (currentUser) {
        lastSyncedProfileJsonRef.current = JSON.stringify(extractProfileFields(formData));
        await saveUserProfile(currentUser, formData);
      }
      setProfileSavedNotice(true);
      window.setTimeout(() => setProfileSavedNotice(false), 2500);
    } catch {
      const msg = 'Gagal menyimpan profil ke cloud. Perubahan tetap tersimpan secara lokal.';
      setProfileSaveError(msg);
      setErrorMessage(msg);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSaveAppConfig = async (nextConfig: AppGlobalConfig) => {
    if (!currentUser || !isAdmin) return;
    await saveGlobalAppConfig(currentUser, nextConfig);
    setAppConfig(nextConfig);
    persistCachedAppConfig(nextConfig);
  };

  const setActiveMenuContent = (nextContent: string, nextDocId?: string | null) => {
    setDraftsByMenu((prev) => ({
      ...prev,
      [activeMenu]: {
        content: nextContent,
        docId: nextDocId !== undefined ? nextDocId : prev[activeMenu].docId,
      },
    }));
  };

  const upsertSavedDocument = (
    menuId: MenuSectionId,
    docContent: string,
    docFormData: GeneratorFormData,
    existingId: string | null
  ): string => {
    const now = new Date().toISOString();
    const title = extractDocumentTitle(docContent, docFormData, menuId);
    const id = existingId || `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const nextDoc: SavedDocument = {
      id,
      menuId,
      title,
      createdAt: now,
      updatedAt: now,
      formData: docFormData,
      content: docContent,
    };

    setSavedDocuments((prev) => {
      const idx = prev.findIndex((d) => d.id === id);
      const mergedDoc: SavedDocument = {
        ...nextDoc,
        createdAt: idx >= 0 ? prev[idx].createdAt : now,
      };
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = mergedDoc;
        return copy;
      }
      return [mergedDoc, ...prev];
    });

    if (currentUser) {
      void saveUserDocument(currentUser, nextDoc, docFormData).catch(() => {});
    }

    return id;
  };

  const streamSseEndpoint = async (
    url: string,
    body: unknown,
    onChunk: (fullText: string) => void
  ): Promise<string> => {
    const controller = new AbortController();
    abortRef.current = controller;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      let msg = `Permintaan gagal (${response.status}).`;
      try {
        const errJson = await response.json();
        if (errJson?.error) msg = errJson.error;
      } catch {
        // Keep default message
      }
      throw new Error(msg);
    }

    if (!response.body) {
      throw new Error('Respons streaming dari server tidak tersedia.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let accumulated = '';
    let receivedDone = false;
    let receivedPartial = false;
    let lastEmitAt = 0;
    let pendingTimer: number | null = null;

    const flushUi = (force = false) => {
      const now = Date.now();
      if (force || now - lastEmitAt >= 90) {
        if (pendingTimer !== null) {
          window.clearTimeout(pendingTimer);
          pendingTimer = null;
        }
        lastEmitAt = now;
        onChunk(accumulated);
      } else if (pendingTimer === null) {
        pendingTimer = window.setTimeout(() => {
          pendingTimer = null;
          lastEmitAt = Date.now();
          onChunk(accumulated);
        }, 90);
      }
    };

    const processBlocks = (blocks: string[]) => {
      for (const block of blocks) {
        if (!block.trim()) continue;
        const lines = block.split('\n');
        let eventName = 'message';
        let dataStr = '';

        for (const line of lines) {
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataStr += line.slice(5).trim();
          }
        }

        if (!dataStr) continue;

        try {
          const parsed = JSON.parse(dataStr);
          if (eventName === 'chunk' && typeof parsed.text === 'string') {
            accumulated += parsed.text;
            flushUi(false);
          } else if (eventName === 'done') {
            receivedDone = true;
            flushUi(true);
          } else if (eventName === 'partial') {
            receivedPartial = true;
            flushUi(true);
          } else if (eventName === 'error') {
            if (pendingTimer !== null) {
              window.clearTimeout(pendingTimer);
              pendingTimer = null;
            }
            throw new Error(parsed.message || 'Gagal menghasilkan dokumen.');
          }
        } catch (parseErr) {
          if (eventName === 'error') {
            throw parseErr;
          }
        }
      }
    };

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          buffer += decoder.decode();
          if (buffer.trim()) {
            processBlocks(buffer.split('\n\n'));
          }
          flushUi(true);
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() || '';
        processBlocks(blocks);
      }
    } finally {
      if (pendingTimer !== null) {
        window.clearTimeout(pendingTimer);
      }
    }

    if (!receivedDone) {
      // Automatically continue seamless generation if Vercel hit its serverless time budget
      // or closed the SSE stream after sending partial output
      const bodyObj = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
      const existingBase =
        url === '/api/continue' && typeof bodyObj.currentContent === 'string'
          ? bodyObj.currentContent
          : '';
      const combinedSoFar = existingBase + accumulated;
      const canAutoResume =
        accumulated.trim().length > 0 &&
        (receivedPartial || url !== '/api/continue') &&
        !controller.signal.aborted;

      if (canAutoResume) {
        let totalAdded = accumulated;
        let currentFull = combinedSoFar;
        let finished = false;
        const maxAutoResumes = 4;

        for (let resumeAttempt = 0; resumeAttempt < maxAutoResumes; resumeAttempt++) {
          if (controller.signal.aborted) break;
          const resCont = await fetch('/api/continue', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              currentContent: currentFull,
              formData: bodyObj.formData || bodyObj,
            }),
            signal: controller.signal,
          });
          if (!resCont.ok || !resCont.body) break;

          const contReader = resCont.body.getReader();
          const contDecoder = new TextDecoder('utf-8');
          let contBuffer = '';
          let contAdded = '';
          let contDone = false;

          const processContBlocks = (blocks: string[]) => {
            for (const block of blocks) {
              if (!block.trim()) continue;
              const lines = block.split('\n');
              let eventName = 'message';
              let dataStr = '';
              for (const line of lines) {
                if (line.startsWith('event:')) eventName = line.slice(6).trim();
                else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
              }
              if (!dataStr) continue;
              try {
                const parsed = JSON.parse(dataStr);
                if (eventName === 'chunk' && typeof parsed.text === 'string') {
                  contAdded += parsed.text;
                  accumulated = totalAdded + contAdded;
                  flushUi(false);
                } else if (eventName === 'done') {
                  contDone = true;
                  flushUi(true);
                } else if (eventName === 'error') {
                  throw new Error(parsed.message || 'Gagal melanjutkan dokumen.');
                }
              } catch (parseErr) {
                if (eventName === 'error') throw parseErr;
              }
            }
          };

          while (true) {
            const { value, done } = await contReader.read();
            if (done) {
              contBuffer += contDecoder.decode();
              if (contBuffer.trim()) processContBlocks(contBuffer.split('\n\n'));
              flushUi(true);
              break;
            }
            contBuffer += contDecoder.decode(value, { stream: true });
            const blocks = contBuffer.split('\n\n');
            contBuffer = blocks.pop() || '';
            processContBlocks(blocks);
          }

          if (contAdded.length === 0) break;
          totalAdded += contAdded;
          currentFull += contAdded;
          if (contDone) {
            finished = true;
            break;
          }
        }

        if (finished) {
          return totalAdded;
        }
      }

      throw new Error(
        'Aliran respons terputus sebelum dokumen selesai tuntas. Klik "Lanjutkan Dokumen" untuk meneruskan dari bagian terakhir.'
      );
    }

    return accumulated;
  };

  const handleGenerate = async () => {
    setValidationError(null);
    setErrorMessage(null);

    if (appConfig.maintenanceMode && !isAdmin) {
      setErrorMessage(
        appConfig.maintenanceMessage ||
          'Sistem sedang dalam pemeliharaan berkala oleh Admin. Silakan coba kembali beberapa saat lagi.'
      );
      return;
    }

    if (!formData.mataPelajaran.trim()) {
      setValidationError('Mohon isi nama Mata Pelajaran terlebih dahulu.');
      return;
    }

    const requiresTopic =
      activeMenu === 'perangkat_ajar' ||
      activeMenu === 'capaian_pembelajaran' ||
      activeMenu === 'alur_tujuan_pembelajaran' ||
      activeMenu === 'modul_ajar' ||
      activeMenu === 'materi_pembelajaran';

    if (requiresTopic && !formData.cpAtauTopik.trim() && !formData.daftarMateriAtauTp.trim()) {
      setValidationError('Mohon isi Capaian Pembelajaran (CP) atau Topik Materi Spesifik.');
      return;
    }

    if (activeMenu === 'perangkat_ajar' && formData.jenisPerangkat.length === 0) {
      setValidationError('Pilih minimal satu komponen perangkat ajar yang ingin dihasilkan.');
      return;
    }

    const targetMenu = activeMenu;
    setIsGenerating(true);
    setDraftsByMenu((prev) => ({
      ...prev,
      [targetMenu]: { content: '', docId: null },
    }));
    const snapshotForm = { ...formData };

    try {
      const finalMarkdown = await streamSseEndpoint(
        '/api/generate',
        { ...snapshotForm, menuId: targetMenu },
        (partial) => {
          setDraftsByMenu((prev) => ({
            ...prev,
            [targetMenu]: { ...prev[targetMenu], content: partial },
          }));
        }
      );

      if (finalMarkdown.trim()) {
        const cleanedFinal = cleanMarkdownForPlainText(finalMarkdown);
        const newId = upsertSavedDocument(targetMenu, cleanedFinal, snapshotForm, null);
        setDraftsByMenu((prev) => ({
          ...prev,
          [targetMenu]: { content: cleanedFinal, docId: newId },
        }));
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setErrorMessage((err as Error).message || 'Terjadi kesalahan saat menghasilkan dokumen.');
      }
    } finally {
      setIsGenerating(false);
      abortRef.current = null;
    }
  };

  const handleRefine = async (instruction: string) => {
    if (!content.trim() || isGenerating || isRefining) return;
    if (appConfig.maintenanceMode && !isAdmin) {
      setErrorMessage(
        appConfig.maintenanceMessage ||
          'Sistem sedang dalam pemeliharaan berkala oleh Admin. Silakan coba kembali beberapa saat lagi.'
      );
      return;
    }
    setErrorMessage(null);
    setIsRefining(true);
    const targetMenu = activeMenu;
    const previousContent = content;
    const existingDocId = activeDocId;
    const snapshotForm = { ...formData, menuId: targetMenu };

    try {
      let receivedAny = false;
      const updatedMarkdown = await streamSseEndpoint(
        '/api/refine',
        {
          currentContent: previousContent,
          instruction,
          formData: snapshotForm,
        },
        (partial) => {
          receivedAny = true;
          setDraftsByMenu((prev) => ({
            ...prev,
            [targetMenu]: { ...prev[targetMenu], content: partial },
          }));
        }
      );

      if (updatedMarkdown.trim()) {
        const cleanedUpdated = cleanMarkdownForPlainText(updatedMarkdown);
        const savedId = upsertSavedDocument(
          targetMenu,
          cleanedUpdated,
          snapshotForm,
          existingDocId
        );
        setDraftsByMenu((prev) => ({
          ...prev,
          [targetMenu]: { content: cleanedUpdated, docId: savedId },
        }));
      } else if (!receivedAny) {
        setDraftsByMenu((prev) => ({
          ...prev,
          [targetMenu]: { content: previousContent, docId: existingDocId },
        }));
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setErrorMessage((err as Error).message || 'Gagal menyempurnakan dokumen.');
      }
      setDraftsByMenu((prev) =>
        prev[targetMenu].content.trim()
          ? prev
          : {
              ...prev,
              [targetMenu]: { content: previousContent, docId: existingDocId },
            }
      );
    } finally {
      setIsRefining(false);
      abortRef.current = null;
    }
  };

  const handleContinue = async () => {
    if (!content.trim() || isGenerating || isRefining) return;
    if (appConfig.maintenanceMode && !isAdmin) {
      setErrorMessage(
        appConfig.maintenanceMessage ||
          'Sistem sedang dalam pemeliharaan berkala oleh Admin. Silakan coba kembali beberapa saat lagi.'
      );
      return;
    }
    setErrorMessage(null);
    setIsGenerating(true);
    const targetMenu = activeMenu;
    const baseContent = content;
    const existingDocId = activeDocId;
    const snapshotForm = { ...formData, menuId: targetMenu };

    try {
      const addedMarkdown = await streamSseEndpoint(
        '/api/continue',
        {
          currentContent: baseContent,
          formData: snapshotForm,
        },
        (partialAdded) => {
          setDraftsByMenu((prev) => ({
            ...prev,
            [targetMenu]: { ...prev[targetMenu], content: baseContent + partialAdded },
          }));
        }
      );

      const merged = cleanMarkdownForPlainText(baseContent + addedMarkdown);
      const savedId = upsertSavedDocument(targetMenu, merged, snapshotForm, existingDocId);
      setDraftsByMenu((prev) => ({
        ...prev,
        [targetMenu]: { content: merged, docId: savedId },
      }));
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setErrorMessage((err as Error).message || 'Gagal melanjutkan dokumen.');
      }
    } finally {
      setIsGenerating(false);
      abortRef.current = null;
    }
  };

  const handleStop = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsGenerating(false);
    setIsRefining(false);
  };

  const handleSelectMenu = (menuId: MenuSectionId) => {
    if (isGenerating || isRefining) return;
    setActiveMenu(menuId);
    setErrorMessage(null);
    setValidationError(null);
    setActiveView('generator');
  };

  const handleResetNew = () => {
    handleStop();
    setDraftsByMenu((prev) => ({
      ...prev,
      [activeMenu]: { content: '', docId: null },
    }));
    setErrorMessage(null);
    setValidationError(null);
    setShowFormPanel(true);
    setActiveView('generator');
  };

  const handleResetForm = () => {
    setFormData((prev) => ({
      ...DEFAULT_FORM_DATA,
      tahunAjaran: appConfig.defaultTahunAjaran || DEFAULT_FORM_DATA.tahunAjaran,
      semester: appConfig.defaultSemester || DEFAULT_FORM_DATA.semester,
      satuanPendidikan: prev.satuanPendidikan,
      namaGuru: prev.namaGuru,
      nipGuru: prev.nipGuru,
      namaKepalaSekolah: prev.namaKepalaSekolah,
      nipKepalaSekolah: prev.nipKepalaSekolah,
      tempatTanggalPengesahan: prev.tempatTanggalPengesahan,
    }));
    setValidationError(null);
  };

  const handleCopy = async () => {
    if (!content) return;
    try {
      await navigator.clipboard.writeText(cleanMarkdownForPlainText(content));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMessage('Gagal menyalin ke clipboard. Anda dapat menyalin manual dari mode Edit Teks.');
    }
  };

  const handleDownloadWord = () => {
    if (!content) return;
    const title = extractDocumentTitle(content, formData, activeMenu);
    downloadAsWordDoc(content, title);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const handleSaveSnapshot = () => {
    if (!content.trim()) return;
    const savedId = upsertSavedDocument(activeMenu, content, formData, activeDocId);
    setActiveMenuContent(content, savedId);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2000);
  };

  const handleOpenSavedDocument = (doc: SavedDocument) => {
    handleStop();
    const targetMenu: MenuSectionId = doc.menuId || 'perangkat_ajar';
    setFormData({ ...DEFAULT_FORM_DATA, ...doc.formData });
    setActiveMenu(targetMenu);
    setDraftsByMenu((prev) => ({
      ...prev,
      [targetMenu]: { content: doc.content, docId: doc.id },
    }));
    setErrorMessage(null);
    setValidationError(null);
    setActiveView('generator');
  };

  const handleDeleteSavedDocument = (id: string) => {
    setSavedDocuments((prev) => prev.filter((d) => d.id !== id));
    setDraftsByMenu((prev) => {
      const updated = { ...prev };
      (Object.keys(updated) as MenuSectionId[]).forEach((k) => {
        if (updated[k].docId === id) {
          updated[k] = { ...updated[k], docId: null };
        }
      });
      return updated;
    });
    if (currentUser) {
      void deleteUserDocument(currentUser.uid, id).catch(() => {});
    }
  };

  const handleClearAllHistory = () => {
    const idsToDelete = savedDocuments.map((d) => d.id);
    setSavedDocuments([]);
    setDraftsByMenu((prev) => {
      const updated = { ...prev };
      (Object.keys(updated) as MenuSectionId[]).forEach((k) => {
        updated[k] = { ...updated[k], docId: null };
      });
      return updated;
    });
    if (currentUser) {
      idsToDelete.forEach((id) => {
        void deleteUserDocument(currentUser.uid, id).catch(() => {});
      });
    }
  };

  const handleLoadExample = (patch: Partial<GeneratorFormData>) => {
    setFormData((prev) => ({
      ...prev,
      ...patch,
    }));
    setValidationError(null);
    setShowFormPanel(true);
  };

  const handleToggleSidebar = () => {
    if (window.innerWidth < 1024) {
      setMobileSidebarOpen((v) => !v);
    } else {
      setDesktopSidebarCollapsed((v) => !v);
    }
  };

  const sidebarActiveItem: SidebarActiveItem =
    activeView === 'generator' ? activeMenu : activeView;

  const topBarSubtitle =
    activeView === 'dashboard'
      ? 'Dashboard Kurikulum Nasional'
      : activeView === 'generator'
      ? getMenuLabel(activeMenu)
      : activeView === 'riwayat'
      ? 'Riwayat Dokumen'
      : activeView === 'panduan'
      ? 'Panduan Kurikulum'
      : activeView === 'admin'
      ? 'Panel Admin Pembuat'
      : 'Profil Pembuat';

  // Show minimal loading gate while Firebase restores session
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f4f7fb] flex flex-col items-center justify-center p-4 gap-3">
        <div className="w-10 h-10 rounded-full border-4 border-[#0b5ed7]/20 border-t-[#0b5ed7] animate-spin" />
        <p className="text-sm font-semibold text-slate-700">Memuat {appConfig.appName}...</p>
      </div>
    );
  }

  // Strict mandatory Google Sign-In Gate: no guest access, no app shell rendered before auth
  if (!currentUser) {
    return (
      <LoginModal
        open={true}
        initialMode={loginModalMode}
        canDismiss={loginModalMode === 'admin'}
        onClose={() => {
          handleCancelLogin();
          setLoginModalMode('user');
        }}
        onGoogleLogin={handleGoogleLogin}
        onCancelLogin={handleCancelLogin}
        errorMessage={loginError}
        errorCode={loginErrorCode}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-[#f4f7fb] text-slate-900">
      <LoginModal
        open={loginModalOpen}
        initialMode={loginModalMode}
        canDismiss={true}
        onClose={() => {
          handleCancelLogin();
          setLoginModalOpen(false);
        }}
        onGoogleLogin={handleGoogleLogin}
        onCancelLogin={handleCancelLogin}
        errorMessage={loginError}
        errorCode={loginErrorCode}
      />

      <LeftMenuSidebar
        activeItem={sidebarActiveItem}
        onSelectDashboard={() => setActiveView('dashboard')}
        onSelectMenu={handleSelectMenu}
        onSelectTab={(tab) => setActiveView(tab)}
        completedMenus={completedMenus}
        savedCount={savedDocuments.length}
        disabled={isGenerating || isRefining}
        mobileOpen={mobileSidebarOpen}
        desktopCollapsed={desktopSidebarCollapsed}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        isAuthenticated={Boolean(currentUser)}
        isAdmin={isAdmin}
        isOwnerAdmin={
          Boolean(currentUser?.email) &&
          currentUser?.email?.toLowerCase() === CREATOR_ADMIN_EMAIL.toLowerCase()
        }
        appName={appConfig.appName}
        businessName={appConfig.businessName}
        creatorName={appConfig.creatorName}
        onOpenLogin={(mode) => openLoginWithMode(mode || 'user')}
        onLogout={handleLogout}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          onToggleSidebar={handleToggleSidebar}
          onOpenProfile={() => setActiveView('profil')}
          onOpenAdmin={() => setActiveView('admin')}
          onGoDashboard={() => setActiveView('dashboard')}
          onOpenLogin={(mode) => openLoginWithMode(mode || 'user')}
          onLogout={handleLogout}
          activeTitle={topBarSubtitle}
          appName={appConfig.appName}
          businessName={appConfig.businessName}
          namaGuru={formData.namaGuru}
          userEmail={currentUser?.email || null}
          userDisplayName={currentUser?.displayName || null}
          isAdmin={isAdmin}
          isOwnerAdmin={
            Boolean(currentUser?.email) &&
            currentUser?.email?.toLowerCase() === CREATOR_ADMIN_EMAIL.toLowerCase()
          }
        />

        {activeView === 'dashboard' && (
          <main className="flex-1">
            <DashboardView
              formData={formData}
              onChangeFormData={setFormData}
              onSaveProfileNow={handleSaveProfileNow}
              isSavingProfile={isSavingProfile}
              profileSavedNotice={profileSavedNotice}
              profileSaveError={profileSaveError}
              savedDocuments={savedDocuments}
              completedMenus={completedMenus}
              onSelectMenu={handleSelectMenu}
              onOpenHistory={() => setActiveView('riwayat')}
              onOpenProfile={() => setActiveView('profil')}
              userEmail={currentUser?.email || null}
              userDisplayName={currentUser?.displayName || null}
              onOpenLogin={(mode) => openLoginWithMode(mode || 'user')}
              isAdmin={isAdmin}
              onOpenAdmin={() => setActiveView('admin')}
              appConfig={appConfig}
            />
          </main>
        )}

        {activeView === 'generator' && (
          <div className="flex-1 flex flex-col lg:flex-row min-h-0">
            {showFormPanel && (
              <GeneratorSidebar
                activeMenu={activeMenu}
                formData={formData}
                onChange={setFormData}
                onGenerate={handleGenerate}
                onStop={handleStop}
                onReset={handleResetForm}
                isGenerating={isGenerating}
                validationError={validationError}
              />
            )}

            <DocumentWorkspace
              activeMenu={activeMenu}
              content={content}
              onContentChange={(next) => setActiveMenuContent(next)}
              formData={formData}
              isGenerating={isGenerating}
              isRefining={isRefining}
              errorMessage={errorMessage}
              onRefine={handleRefine}
              onCopy={handleCopy}
              copied={copied}
              onDownloadWord={handleDownloadWord}
              onPrintPdf={handlePrintPdf}
              onSaveSnapshot={handleSaveSnapshot}
              justSaved={justSaved}
              onLoadExample={handleLoadExample}
              showFormPanel={showFormPanel}
              onToggleFormPanel={() => setShowFormPanel((v) => !v)}
              onRetry={handleGenerate}
              onContinue={handleContinue}
            />
          </div>
        )}

        {activeView === 'riwayat' && (
          <main className="flex-1">
            <Suspense
              fallback={
                <div className="p-10 text-center text-xs text-slate-500">Memuat riwayat...</div>
              }
            >
              <HistoryView
                documents={savedDocuments}
                userEmail={currentUser?.email || null}
                onOpenDocument={handleOpenSavedDocument}
                onDeleteDocument={handleDeleteSavedDocument}
                onClearAll={handleClearAllHistory}
                onStartNew={handleResetNew}
              />
            </Suspense>
          </main>
        )}

        {activeView === 'panduan' && (
          <main className="flex-1">
            <Suspense
              fallback={
                <div className="p-10 text-center text-xs text-slate-500">Memuat panduan...</div>
              }
            >
              <CurriculumGuideView onStartGenerator={() => setActiveView('generator')} />
            </Suspense>
          </main>
        )}

        {activeView === 'profil' && (
          <main className="flex-1">
            <Suspense
              fallback={
                <div className="p-10 text-center text-xs text-slate-500">Memuat profil...</div>
              }
            >
              <CreatorProfileView
                onStartGenerator={() => setActiveView('generator')}
                appConfig={appConfig}
              />
            </Suspense>
          </main>
        )}

        {activeView === 'admin' && (
          <main className="flex-1">
            <Suspense
              fallback={
                <div className="p-10 text-center text-xs text-slate-500">
                  Memuat dashboard admin...
                </div>
              }
            >
              <AdminPanelView
                isAdmin={isAdmin}
                currentUser={currentUser}
                userEmail={currentUser?.email || null}
                appConfig={appConfig}
                onSaveAppConfig={handleSaveAppConfig}
                onOpenAdminLogin={() => openLoginWithMode('admin')}
                onBackToApp={() => setActiveView('dashboard')}
              />
            </Suspense>
          </main>
        )}
      </div>
    </div>
  );
}
