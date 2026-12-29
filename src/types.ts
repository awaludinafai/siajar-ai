export type JenjangId = 'PAUD' | 'SD' | 'SMP' | 'SMA' | 'SMK' | 'SLB';

export type MenuSectionId =
  | 'perangkat_ajar'
  | 'analisis_alokasi_waktu'
  | 'capaian_pembelajaran'
  | 'alur_tujuan_pembelajaran'
  | 'program_semester'
  | 'program_tahunan'
  | 'modul_ajar'
  | 'materi_pembelajaran';

export type DeviceTypeId =
  | 'analisis_cp'
  | 'modul_ajar'
  | 'lkpd_bahan'
  | 'bank_soal'
  | 'kokurikuler';

export type DimensionId =
  | 'keimanan'
  | 'kewargaan'
  | 'penalaran_kritis'
  | 'kreativitas'
  | 'kolaborasi'
  | 'kemandirian'
  | 'kesehatan'
  | 'komunikasi';

export interface GeneratorFormData {
  jenjang: JenjangId;
  fase: string;
  programKeahlian: string;
  kekhususanSlb: string;
  mataPelajaran: string;
  kelas: string;
  semester: 'Ganjil' | 'Genap';
  tahunAjaran: string;
  alokasiJp: number;
  menitPerJp: number;
  jpPerMinggu: number;
  jumlahMingguSemester: number;
  mingguTidakEfektif: number;
  keteranganMingguTidakEfektif: string;
  cpAtauTopik: string;
  elemenCp: string;
  daftarMateriAtauTp: string;
  modelPembelajaran: string;
  jenisPerangkat: DeviceTypeId[];
  karakteristikSiswa: string;
  kearifanLokal: string;
  kondisiSarana: string;
  dimensiProfil: DimensionId[];
  namaGuru: string;
  nipGuru: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  tempatTanggalPengesahan: string;
  satuanPendidikan: string;
  generationSpeed?: 'cepat' | 'mendalam';
}

export interface SavedDocument {
  id: string;
  menuId: MenuSectionId;
  title: string;
  createdAt: string;
  updatedAt: string;
  formData: GeneratorFormData;
  content: string;
}

export interface RefineAction {
  id: string;
  label: string;
  instruction: string;
}

export interface MenuDefinition {
  id: MenuSectionId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface AppGlobalConfig {
  appName: string;
  tagline: string;
  defaultTahunAjaran: string;
  defaultSemester: 'Ganjil' | 'Genap';
  announcementText: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  creatorName: string;
  businessName: string;
  pricingEnabled: boolean;
  freeQuotaPerMonth: number;
  planProName: string;
  planProPrice: number;
  planSchoolName: string;
  planSchoolPrice: number;
  paymentContactWhatsapp: string;
  paymentInstructions: string;
  updatedBy: string;
  updatedAt?: string;
}

export interface AdminUserSummary {
  uid: string;
  email: string;
  displayName: string;
  satuanPendidikan: string;
  namaGuru: string;
  namaKepalaSekolah: string;
  jenjang: string;
  mataPelajaran: string;
  documentCount: number;
  updatedAt: string;
}

export interface AdminRecord {
  uid: string;
  email: string;
  role: 'admin';
  addedBy: string;
  createdAt: string;
}

export interface AdminDashboardStats {
  totalUsers: number;
  totalSchools: number;
  totalDocuments: number;
  jenjangCounts: Record<string, number>;
  mapelCounts: Record<string, number>;
  activeThisWeek: number;
  users: AdminUserSummary[];
}
