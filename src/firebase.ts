import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { DEFAULT_FORM_DATA } from './data/curriculum';
import {
  AdminDashboardStats,
  AdminRecord,
  AdminUserSummary,
  AppGlobalConfig,
  GeneratorFormData,
  MenuSectionId,
  SavedDocument,
} from './types';

const PENDING_LOGIN_MODE_KEY = 'siajar_pending_login_mode';

function isEmbeddedFrame(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export const USE_REDIRECT_AUTH =
  typeof window !== 'undefined' &&
  window.location.hostname === 'siajar-ai.vercel.app' &&
  !isEmbeddedFrame();

const effectiveFirebaseConfig = USE_REDIRECT_AUTH
  ? { ...firebaseConfig, authDomain: window.location.hostname }
  : firebaseConfig;

const app = initializeApp(effectiveFirebaseConfig);
export const db =
  firebaseConfig.firestoreDatabaseId &&
  firebaseConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const CREATOR_ADMIN_EMAIL = 'awaludinfadilah309@gmail.com';

export const DEFAULT_APP_CONFIG: AppGlobalConfig = {
  appName: 'SiAjar AI',
  tagline: 'Kurikulum Nasional · Permendikdasmen No. 13 Tahun 2025',
  defaultTahunAjaran: '2026/2027',
  defaultSemester: 'Ganjil',
  announcementText: '',
  maintenanceMode: false,
  maintenanceMessage:
    'Sistem sedang dalam pemeliharaan berkala oleh Admin Pembuat. Silakan coba kembali beberapa saat lagi.',
  creatorName: 'Awaludin Fadilah',
  businessName: 'Afweb Teknologi',
  pricingEnabled: false,
  freeQuotaPerMonth: 10,
  planProName: 'Guru Pro',
  planProPrice: 49000,
  planSchoolName: 'Sekolah / Instansi',
  planSchoolPrice: 199000,
  paymentContactWhatsapp: '',
  paymentInstructions: '',
  updatedBy: CREATOR_ADMIN_EMAIL,
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface AuthErrorDetail {
  code: string;
  message: string;
}

export function classifyAuthError(err: unknown): AuthErrorDetail {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : String(err);
  const combined = `${code} ${msg}`;

  if (combined.includes('popup-closed-by-user')) {
    return {
      code: 'auth/popup-closed-by-user',
      message:
        'Jendela login Google ditutup sebelum selesai. Pastikan pop-up diizinkan lalu tekan satu kali untuk mencoba lagi.',
    };
  }

  if (combined.includes('cancelled-popup-request')) {
    return {
      code: 'auth/cancelled-popup-request',
      message:
        'Permintaan login sebelumnya dibatalkan karena tombol ditekan berulang kali. Tunggu sebentar lalu ketuk satu kali.',
    };
  }

  if (combined.includes('popup-blocked')) {
    return {
      code: 'auth/popup-blocked',
      message:
        'Pop-up login diblokir oleh browser. Klik ikon pop-up terblokir (atau ikon setelan/gembok) di bilah alamat browser, pilih Izinkan Pop-up & Pengalihan, lalu muat ulang dan coba masuk lagi.',
    };
  }

  if (combined.includes('unauthorized-domain')) {
    return {
      code: 'auth/unauthorized-domain',
      message:
        'Domain ini belum terdaftar di Firebase Authentication. Hubungi Admin aplikasi untuk menambahkan domain.',
    };
  }

  if (combined.includes('popup-timeout')) {
    return {
      code: 'auth/popup-timeout',
      message:
        'Jendela login Google terlalu lama merespons. Pastikan pop-up tidak terblokir atau tertutup, lalu coba masuk kembali.',
    };
  }

  if (combined.includes('network-request-failed')) {
    return {
      code: 'auth/network-request-failed',
      message: 'Koneksi internet bermasalah saat menghubungi Google. Periksa jaringan lalu coba lagi.',
    };
  }

  if (combined.includes('redirect-cancelled-by-user')) {
    return {
      code: 'auth/redirect-cancelled-by-user',
      message: 'Proses login Google dibatalkan. Silakan tekan masuk kembali.',
    };
  }

  return {
    code: code || 'auth/unknown',
    message: 'Gagal masuk dengan akun Google. Periksa koneksi internet lalu coba lagi.',
  };
}

export async function signInWithGooglePopup(timeoutMs = 35000): Promise<User> {
  let timer: number | undefined;
  try {
    const popupPromise = signInWithPopup(auth, googleProvider).then((cred) => cred.user);
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => {
        const err = new Error('auth/popup-timeout');
        (err as { code?: string }).code = 'auth/popup-timeout';
        reject(err);
      }, timeoutMs);
    });
    return await Promise.race([popupPromise, timeoutPromise]);
  } catch (err) {
    if (auth.currentUser) {
      return auth.currentUser;
    }
    throw err;
  } finally {
    if (timer !== undefined) {
      window.clearTimeout(timer);
    }
  }
}

export function getPendingLoginMode(): 'user' | 'admin' | null {
  try {
    const val = sessionStorage.getItem(PENDING_LOGIN_MODE_KEY);
    return val === 'admin' || val === 'user' ? val : null;
  } catch {
    return null;
  }
}

export function clearPendingLoginMode(): void {
  try {
    sessionStorage.removeItem(PENDING_LOGIN_MODE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export async function signInWithGoogleRedirect(mode: 'user' | 'admin'): Promise<void> {
  try {
    sessionStorage.setItem(PENDING_LOGIN_MODE_KEY, mode);
  } catch {
    // Ignore storage access errors
  }
  await signInWithRedirect(auth, googleProvider);
}

export async function consumeGoogleRedirectResult(): Promise<{
  user: User | null;
  pendingMode: 'user' | 'admin' | null;
}> {
  const cred = await getRedirectResult(auth);
  const pendingMode = getPendingLoginMode();
  clearPendingLoginMode();
  return { user: cred?.user ?? null, pendingMode };
}

export async function signOutFirebase(): Promise<void> {
  clearPendingLoginMode();
  await signOut(auth);
}

export async function checkIsUserAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === CREATOR_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  let timer: number | undefined;
  try {
    const readPromise = getDoc(doc(db, 'admins', user.uid)).then((snap) => snap.exists());
    const timeoutPromise = new Promise<boolean>((resolve) => {
      timer = window.setTimeout(() => resolve(false), 4000);
    });
    return await Promise.race([readPromise, timeoutPromise]);
  } catch {
    return false;
  } finally {
    if (timer !== undefined) {
      window.clearTimeout(timer);
    }
  }
}

const VALID_JENJANG = new Set(['PAUD', 'SD', 'SMP', 'SMA', 'SMK', 'SLB']);
const VALID_SEMESTER = new Set(['Ganjil', 'Genap']);
const VALID_DEVICES = new Set([
  'analisis_cp',
  'modul_ajar',
  'lkpd_bahan',
  'bank_soal',
  'kokurikuler',
]);
const VALID_DIMENSIONS = new Set([
  'keimanan',
  'kewargaan',
  'penalaran_kritis',
  'kreativitas',
  'kolaborasi',
  'kemandirian',
  'kesehatan',
  'komunikasi',
]);

function clampNum(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function sanitizeStr(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.slice(0, maxLen) : '';
}

function sanitizeFormSnapshot(formData: GeneratorFormData): Record<string, unknown> {
  return {
    jenjang: VALID_JENJANG.has(formData.jenjang) ? formData.jenjang : 'SMP',
    fase: sanitizeStr(formData.fase, 40),
    programKeahlian: sanitizeStr(formData.programKeahlian, 150),
    kekhususanSlb: sanitizeStr(formData.kekhususanSlb, 150),
    mataPelajaran: sanitizeStr(formData.mataPelajaran, 150),
    kelas: sanitizeStr(formData.kelas, 60),
    semester: VALID_SEMESTER.has(formData.semester) ? formData.semester : 'Ganjil',
    tahunAjaran: sanitizeStr(formData.tahunAjaran, 30),
    alokasiJp: clampNum(formData.alokasiJp, 0, 100, 4),
    menitPerJp: clampNum(formData.menitPerJp, 15, 120, 40),
    jpPerMinggu: clampNum(formData.jpPerMinggu, 1, 40, 2),
    jumlahMingguSemester: clampNum(formData.jumlahMingguSemester, 10, 30, 20),
    mingguTidakEfektif: clampNum(formData.mingguTidakEfektif, 0, 15, 3),
    keteranganMingguTidakEfektif: sanitizeStr(formData.keteranganMingguTidakEfektif, 400),
    cpAtauTopik: sanitizeStr(formData.cpAtauTopik, 8000),
    elemenCp: sanitizeStr(formData.elemenCp, 500),
    daftarMateriAtauTp: sanitizeStr(formData.daftarMateriAtauTp, 8000),
    modelPembelajaran: sanitizeStr(formData.modelPembelajaran, 150),
    jenisPerangkat: (formData.jenisPerangkat || [])
      .filter((d) => VALID_DEVICES.has(d))
      .slice(0, 5),
    karakteristikSiswa: sanitizeStr(formData.karakteristikSiswa, 1000),
    kearifanLokal: sanitizeStr(formData.kearifanLokal, 500),
    kondisiSarana: sanitizeStr(formData.kondisiSarana, 500),
    dimensiProfil: (formData.dimensiProfil || [])
      .filter((d) => VALID_DIMENSIONS.has(d))
      .slice(0, 8),
    namaGuru: sanitizeStr(formData.namaGuru, 150),
    nipGuru: sanitizeStr(formData.nipGuru, 60),
    namaKepalaSekolah: sanitizeStr(formData.namaKepalaSekolah, 150),
    nipKepalaSekolah: sanitizeStr(formData.nipKepalaSekolah, 60),
    tempatTanggalPengesahan: sanitizeStr(formData.tempatTanggalPengesahan, 120),
    satuanPendidikan: sanitizeStr(formData.satuanPendidikan, 200),
  };
}

function buildProfileFields(user: User, formData: GeneratorFormData) {
  return {
    email: sanitizeStr(user.email || '', 200),
    displayName: sanitizeStr(user.displayName || formData.namaGuru || 'Pengguna SiAjar', 150),
    satuanPendidikan: sanitizeStr(formData.satuanPendidikan, 200),
    namaGuru: sanitizeStr(formData.namaGuru, 150),
    nipGuru: sanitizeStr(formData.nipGuru, 60),
    namaKepalaSekolah: sanitizeStr(formData.namaKepalaSekolah, 150),
    nipKepalaSekolah: sanitizeStr(formData.nipKepalaSekolah, 60),
    tempatTanggalPengesahan: sanitizeStr(formData.tempatTanggalPengesahan, 120),
    jenjang: VALID_JENJANG.has(formData.jenjang) ? formData.jenjang : 'SMP',
    fase: sanitizeStr(formData.fase, 40) || 'Fase D',
    programKeahlian: sanitizeStr(formData.programKeahlian, 150),
    kekhususanSlb: sanitizeStr(formData.kekhususanSlb, 150),
    mataPelajaran: sanitizeStr(formData.mataPelajaran, 150),
    kelas: sanitizeStr(formData.kelas, 60),
    semester: VALID_SEMESTER.has(formData.semester) ? formData.semester : 'Ganjil',
    tahunAjaran: sanitizeStr(formData.tahunAjaran, 30) || '2026/2027',
    alokasiJp: clampNum(formData.alokasiJp, 0, 100, 4),
    menitPerJp: clampNum(formData.menitPerJp, 15, 120, 40),
    jpPerMinggu: clampNum(formData.jpPerMinggu, 1, 40, 2),
    jumlahMingguSemester: clampNum(formData.jumlahMingguSemester, 10, 30, 20),
    mingguTidakEfektif: clampNum(formData.mingguTidakEfektif, 0, 15, 3),
    keteranganMingguTidakEfektif: sanitizeStr(formData.keteranganMingguTidakEfektif, 400),
    modelPembelajaran: sanitizeStr(formData.modelPembelajaran, 150),
    jenisPerangkat: (formData.jenisPerangkat || [])
      .filter((d) => VALID_DEVICES.has(d))
      .slice(0, 5),
    dimensiProfil: (formData.dimensiProfil || [])
      .filter((d) => VALID_DIMENSIONS.has(d))
      .slice(0, 8),
    kondisiSarana: sanitizeStr(formData.kondisiSarana, 500),
    kearifanLokal: sanitizeStr(formData.kearifanLokal, 500),
    karakteristikSiswa: sanitizeStr(formData.karakteristikSiswa, 1000),
  };
}

export async function loadGlobalAppConfig(): Promise<AppGlobalConfig> {
  const path = 'app_config/global';
  try {
    const snap = await getDoc(doc(db, 'app_config', 'global'));
    if (!snap.exists()) return DEFAULT_APP_CONFIG;
    const d = snap.data();
    return {
      appName: typeof d.appName === 'string' && d.appName ? d.appName : DEFAULT_APP_CONFIG.appName,
      tagline: typeof d.tagline === 'string' ? d.tagline : DEFAULT_APP_CONFIG.tagline,
      defaultTahunAjaran:
        typeof d.defaultTahunAjaran === 'string' && d.defaultTahunAjaran
          ? d.defaultTahunAjaran
          : DEFAULT_APP_CONFIG.defaultTahunAjaran,
      defaultSemester: VALID_SEMESTER.has(d.defaultSemester)
        ? d.defaultSemester
        : DEFAULT_APP_CONFIG.defaultSemester,
      announcementText: typeof d.announcementText === 'string' ? d.announcementText : '',
      maintenanceMode: Boolean(d.maintenanceMode),
      maintenanceMessage:
        typeof d.maintenanceMessage === 'string'
          ? d.maintenanceMessage
          : DEFAULT_APP_CONFIG.maintenanceMessage,
      creatorName:
        typeof d.creatorName === 'string' && d.creatorName
          ? d.creatorName
          : DEFAULT_APP_CONFIG.creatorName,
      businessName:
        typeof d.businessName === 'string' && d.businessName
          ? d.businessName.toLowerCase() === 'afweb teknologi'
            ? 'Afweb Teknologi'
            : d.businessName
          : DEFAULT_APP_CONFIG.businessName,
      pricingEnabled: typeof d.pricingEnabled === 'boolean' ? d.pricingEnabled : false,
      freeQuotaPerMonth:
        typeof d.freeQuotaPerMonth === 'number' && Number.isFinite(d.freeQuotaPerMonth)
          ? clampNum(d.freeQuotaPerMonth, 0, 1000, DEFAULT_APP_CONFIG.freeQuotaPerMonth)
          : DEFAULT_APP_CONFIG.freeQuotaPerMonth,
      planProName:
        typeof d.planProName === 'string' && d.planProName
          ? d.planProName
          : DEFAULT_APP_CONFIG.planProName,
      planProPrice:
        typeof d.planProPrice === 'number' && Number.isFinite(d.planProPrice)
          ? clampNum(d.planProPrice, 0, 100000000, DEFAULT_APP_CONFIG.planProPrice)
          : DEFAULT_APP_CONFIG.planProPrice,
      planSchoolName:
        typeof d.planSchoolName === 'string' && d.planSchoolName
          ? d.planSchoolName
          : DEFAULT_APP_CONFIG.planSchoolName,
      planSchoolPrice:
        typeof d.planSchoolPrice === 'number' && Number.isFinite(d.planSchoolPrice)
          ? clampNum(d.planSchoolPrice, 0, 500000000, DEFAULT_APP_CONFIG.planSchoolPrice)
          : DEFAULT_APP_CONFIG.planSchoolPrice,
      paymentContactWhatsapp:
        typeof d.paymentContactWhatsapp === 'string' ? d.paymentContactWhatsapp : '',
      paymentInstructions:
        typeof d.paymentInstructions === 'string' ? d.paymentInstructions : '',
      updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : CREATOR_ADMIN_EMAIL,
      updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : undefined,
    };
  } catch {
    return DEFAULT_APP_CONFIG;
  }
}

export async function saveGlobalAppConfig(
  user: User,
  config: AppGlobalConfig
): Promise<void> {
  const path = 'app_config/global';
  const docRef = doc(db, 'app_config', 'global');
  const payload = {
    appName: sanitizeStr(config.appName.trim() || 'SiAjar AI', 80),
    tagline: sanitizeStr(config.tagline, 160),
    defaultTahunAjaran: sanitizeStr(config.defaultTahunAjaran || '2026/2027', 30),
    defaultSemester: VALID_SEMESTER.has(config.defaultSemester) ? config.defaultSemester : 'Ganjil',
    announcementText: sanitizeStr(config.announcementText, 600),
    maintenanceMode: Boolean(config.maintenanceMode),
    maintenanceMessage: sanitizeStr(config.maintenanceMessage, 400),
    creatorName: sanitizeStr(config.creatorName || 'Awaludin Fadilah', 120),
    businessName: sanitizeStr(config.businessName || 'Afweb Teknologi', 120),
    pricingEnabled: Boolean(config.pricingEnabled),
    freeQuotaPerMonth: clampNum(config.freeQuotaPerMonth, 0, 1000, 10),
    planProName: sanitizeStr(config.planProName.trim() || 'Guru Pro', 80),
    planProPrice: clampNum(config.planProPrice, 0, 100000000, 49000),
    planSchoolName: sanitizeStr(config.planSchoolName.trim() || 'Sekolah / Instansi', 80),
    planSchoolPrice: clampNum(config.planSchoolPrice, 0, 500000000, 199000),
    paymentContactWhatsapp: sanitizeStr(config.paymentContactWhatsapp, 40),
    paymentInstructions: sanitizeStr(config.paymentInstructions, 600),
    updatedBy: sanitizeStr(user.email || CREATOR_ADMIN_EMAIL, 200),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      await setDoc(docRef, payload);
    } else {
      await updateDoc(docRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadRegisteredUsersForAdmin(): Promise<AdminDashboardStats> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const items: AdminUserSummary[] = snap.docs.map((item) => {
      const d = item.data();
      return {
        uid: item.id,
        email: typeof d.email === 'string' ? d.email : '',
        displayName: typeof d.displayName === 'string' ? d.displayName : '',
        satuanPendidikan: typeof d.satuanPendidikan === 'string' ? d.satuanPendidikan : '',
        namaGuru: typeof d.namaGuru === 'string' ? d.namaGuru : '',
        namaKepalaSekolah: typeof d.namaKepalaSekolah === 'string' ? d.namaKepalaSekolah : '',
        jenjang: typeof d.jenjang === 'string' ? d.jenjang : '',
        mataPelajaran: typeof d.mataPelajaran === 'string' ? d.mataPelajaran : '',
        documentCount: 0,
        updatedAt: toIsoString(d.updatedAt),
      };
    });

    items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    // Fetch exact document counts without downloading full document bodies
    const countTargets = items.slice(0, 50);
    await Promise.all(
      countTargets.map(async (u) => {
        try {
          const countSnap = await getCountFromServer(
            query(collection(db, 'users', u.uid, 'documents'), where('ownerId', '==', u.uid))
          );
          u.documentCount = countSnap.data().count;
        } catch {
          u.documentCount = 0;
        }
      })
    );

    const uniqueSchools = new Set<string>();
    const jenjangCounts: Record<string, number> = {};
    const mapelCounts: Record<string, number> = {};
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    let activeThisWeek = 0;
    let totalDocuments = 0;

    for (const u of items) {
      const schoolKey = u.satuanPendidikan.trim().toLowerCase();
      if (schoolKey) uniqueSchools.add(schoolKey);
      const jenjangKey = u.jenjang.trim() || 'Lainnya';
      jenjangCounts[jenjangKey] = (jenjangCounts[jenjangKey] || 0) + 1;
      const mapelKey = u.mataPelajaran.trim();
      if (mapelKey) {
        mapelCounts[mapelKey] = (mapelCounts[mapelKey] || 0) + 1;
      }
      if (new Date(u.updatedAt).getTime() >= weekAgo) activeThisWeek++;
      totalDocuments += u.documentCount;
    }

    return {
      totalUsers: items.length,
      totalSchools: uniqueSchools.size,
      totalDocuments,
      jenjangCounts,
      mapelCounts,
      activeThisWeek,
      users: items,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAdminsList(): Promise<AdminRecord[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((item) => {
        const d = item.data();
        return {
          uid: typeof d.uid === 'string' ? d.uid : item.id,
          email: typeof d.email === 'string' ? d.email : '',
          role: 'admin' as const,
          addedBy: typeof d.addedBy === 'string' ? d.addedBy : CREATOR_ADMIN_EMAIL,
          createdAt: toIsoString(d.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAdminUser(
  currentUser: User,
  targetUid: string,
  targetEmail: string
): Promise<void> {
  const safeUid = targetUid.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `admins/${safeUid}`;
  try {
    await setDoc(doc(db, 'admins', safeUid), {
      uid: safeUid,
      email: sanitizeStr(targetEmail.trim(), 200),
      role: 'admin',
      addedBy: sanitizeStr(currentUser.email || CREATOR_ADMIN_EMAIL, 200),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminUser(targetUid: string): Promise<void> {
  const safeUid = targetUid.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `admins/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'admins', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadUserDocumentsForAdmin(uid: string): Promise<SavedDocument[]> {
  return loadUserDocuments(uid);
}

export async function loadUserProfile(
  user: User
): Promise<{ formPatch: Partial<GeneratorFormData> } | null> {
  const path = `users/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      formPatch: {
        satuanPendidikan: typeof d.satuanPendidikan === 'string' ? d.satuanPendidikan : '',
        namaGuru: typeof d.namaGuru === 'string' ? d.namaGuru : '',
        nipGuru: typeof d.nipGuru === 'string' ? d.nipGuru : '',
        namaKepalaSekolah: typeof d.namaKepalaSekolah === 'string' ? d.namaKepalaSekolah : '',
        nipKepalaSekolah: typeof d.nipKepalaSekolah === 'string' ? d.nipKepalaSekolah : '',
        tempatTanggalPengesahan:
          typeof d.tempatTanggalPengesahan === 'string' ? d.tempatTanggalPengesahan : '',
        jenjang: VALID_JENJANG.has(d.jenjang) ? d.jenjang : DEFAULT_FORM_DATA.jenjang,
        fase: typeof d.fase === 'string' && d.fase ? d.fase : DEFAULT_FORM_DATA.fase,
        programKeahlian:
          typeof d.programKeahlian === 'string'
            ? d.programKeahlian
            : DEFAULT_FORM_DATA.programKeahlian,
        kekhususanSlb:
          typeof d.kekhususanSlb === 'string' ? d.kekhususanSlb : DEFAULT_FORM_DATA.kekhususanSlb,
        mataPelajaran:
          typeof d.mataPelajaran === 'string' && d.mataPelajaran
            ? d.mataPelajaran
            : DEFAULT_FORM_DATA.mataPelajaran,
        kelas: typeof d.kelas === 'string' && d.kelas ? d.kelas : DEFAULT_FORM_DATA.kelas,
        semester: VALID_SEMESTER.has(d.semester) ? d.semester : DEFAULT_FORM_DATA.semester,
        tahunAjaran:
          typeof d.tahunAjaran === 'string' && d.tahunAjaran
            ? d.tahunAjaran
            : DEFAULT_FORM_DATA.tahunAjaran,
        alokasiJp: typeof d.alokasiJp === 'number' ? d.alokasiJp : DEFAULT_FORM_DATA.alokasiJp,
        menitPerJp: typeof d.menitPerJp === 'number' ? d.menitPerJp : DEFAULT_FORM_DATA.menitPerJp,
        jpPerMinggu:
          typeof d.jpPerMinggu === 'number' ? d.jpPerMinggu : DEFAULT_FORM_DATA.jpPerMinggu,
        jumlahMingguSemester:
          typeof d.jumlahMingguSemester === 'number'
            ? d.jumlahMingguSemester
            : DEFAULT_FORM_DATA.jumlahMingguSemester,
        mingguTidakEfektif:
          typeof d.mingguTidakEfektif === 'number'
            ? d.mingguTidakEfektif
            : DEFAULT_FORM_DATA.mingguTidakEfektif,
        keteranganMingguTidakEfektif:
          typeof d.keteranganMingguTidakEfektif === 'string'
            ? d.keteranganMingguTidakEfektif
            : DEFAULT_FORM_DATA.keteranganMingguTidakEfektif,
        modelPembelajaran:
          typeof d.modelPembelajaran === 'string' && d.modelPembelajaran
            ? d.modelPembelajaran
            : DEFAULT_FORM_DATA.modelPembelajaran,
        jenisPerangkat: Array.isArray(d.jenisPerangkat)
          ? d.jenisPerangkat
          : DEFAULT_FORM_DATA.jenisPerangkat,
        dimensiProfil: Array.isArray(d.dimensiProfil)
          ? d.dimensiProfil
          : DEFAULT_FORM_DATA.dimensiProfil,
        kondisiSarana:
          typeof d.kondisiSarana === 'string' ? d.kondisiSarana : DEFAULT_FORM_DATA.kondisiSarana,
        kearifanLokal: typeof d.kearifanLokal === 'string' ? d.kearifanLokal : '',
        karakteristikSiswa:
          typeof d.karakteristikSiswa === 'string' ? d.karakteristikSiswa : '',
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(user: User, formData: GeneratorFormData): Promise<void> {
  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);
  const fields = buildProfileFields(user, formData);

  try {
    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      await setDoc(docRef, {
        ownerId: user.uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function loadUserDocuments(uid: string): Promise<SavedDocument[]> {
  const path = `users/${uid}/documents`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const docs: SavedDocument[] = snap.docs.map((item) => {
      const d = item.data();
      const formSnap = (d.formSnapshot || {}) as Partial<GeneratorFormData>;
      return {
        id: item.id,
        menuId: (d.menuId as MenuSectionId) || 'perangkat_ajar',
        title: typeof d.title === 'string' ? d.title : 'Dokumen SiAjar AI',
        content: typeof d.content === 'string' ? d.content : '',
        createdAt: toIsoString(d.createdAt),
        updatedAt: toIsoString(d.updatedAt),
        formData: {
          ...DEFAULT_FORM_DATA,
          ...formSnap,
        },
      };
    });
    docs.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return docs;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserDocument(
  user: User,
  docRecord: SavedDocument,
  currentProfileForm: GeneratorFormData
): Promise<void> {
  const safeId = docRecord.id.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `users/${user.uid}/documents/${safeId}`;
  const docRef = doc(db, 'users', user.uid, 'documents', safeId);

  try {
    const parentRef = doc(db, 'users', user.uid);
    const parentSnap = await getDoc(parentRef);
    if (!parentSnap.exists()) {
      await setDoc(parentRef, {
        ownerId: user.uid,
        ...buildProfileFields(user, currentProfileForm),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const existingDoc = await getDoc(docRef);
    const payload = {
      menuId: docRecord.menuId,
      title: sanitizeStr(docRecord.title || 'Dokumen Perangkat Ajar', 200) || 'Dokumen Perangkat Ajar',
      content: sanitizeStr(docRecord.content, 300000),
      formSnapshot: sanitizeFormSnapshot(docRecord.formData),
    };

    if (!existingDoc.exists()) {
      await setDoc(docRef, {
        ownerId: user.uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserDocument(uid: string, docId: string): Promise<void> {
  const safeId = docId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `users/${uid}/documents/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'documents', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
