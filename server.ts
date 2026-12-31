import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { FinishReason, GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '4mb' }));

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

type MenuSectionId =
  | 'perangkat_ajar'
  | 'analisis_alokasi_waktu'
  | 'capaian_pembelajaran'
  | 'alur_tujuan_pembelajaran'
  | 'program_semester'
  | 'program_tahunan'
  | 'modul_ajar'
  | 'materi_pembelajaran';

const DEVICE_LABELS: Record<string, string> = {
  analisis_cp:
    'Analisis Capaian Pembelajaran (CP) menjadi Tujuan Pembelajaran (TP) dan Alur Tujuan Pembelajaran (ATP)',
  modul_ajar: 'Modul Ajar Pendekatan Pembelajaran Mendalam (Deep Learning)',
  lkpd_bahan: 'Lembar Kerja Peserta Didik (LKPD) & Bahan Ajar Esensial',
  bank_soal: 'Bank Soal HOTS (C4–C6), Kisi-Kisi, Kunci Jawaban & Rubrik Asesmen',
  kokurikuler: 'Rancangan Proyek Kokurikuler Lintas Disiplin',
};

const DIMENSION_LABELS: Record<string, string> = {
  keimanan: 'Keimanan dan Ketakwaan terhadap Tuhan YME',
  kewargaan: 'Kewargaan',
  penalaran_kritis: 'Penalaran Kritis',
  kreativitas: 'Kreativitas',
  kolaborasi: 'Kolaborasi',
  kemandirian: 'Kemandirian',
  kesehatan: 'Kesehatan',
  komunikasi: 'Komunikasi',
};

const SYSTEM_INSTRUCTION = `Anda adalah Pakar Pengembang Kurikulum Nasional Indonesia dan Instruksional Desainer Senior Kemendikdasmen yang menguasai Permendikdasmen No. 13 Tahun 2025 tentang Kurikulum dan Pendekatan Pembelajaran Mendalam (Deep Learning).

ATURAN WAJIB STRUKTUR & KUALITAS OUTPUT:
1. Seluruh dokumen HARUS ditulis dalam Bahasa Indonesia yang baku, pedagogis, operasional, dan siap pakai oleh guru serta administrasi sekolah.
2. Langsung mulai dokumen sesuai format yang diminta — JANGAN menuliskan kalimat sapaan, pembuka percakapan, atau penutup seperti "Berikut adalah...".
3. Wajib menerapkan kerangka **Pembelajaran Mendalam (Deep Learning)** sesuai kebijakan Kemendikdasmen terbaru:
   - **3 Prinsip Pembelajaran**: Berkesadaran (Mindful), Bermakna (Meaningful), Menggembirakan (Joyful).
   - **3 Pengalaman Belajar**: Memahami, Mengaplikasi, Merefleksi.
   - **Strategi Pembelajaran Berdiferensiasi**: Konten, Proses, dan Produk (serta Lingkungan Belajar bila relevan).
   - **8 Dimensi Profil Lulusan**: mengintegrasikan dimensi yang dipilih secara konkret.
4. Jika kondisi sarana menyatakan keterbatasan proyektor/internet, rancangan aktivitas WAJIB bersifat **unplugged / luring kontekstual** menggunakan media nyata.
5. Jika jenjang SMK dipilih, kaitkan dengan **Program Keahlian** dan kebutuhan dunia kerja/industri. Jika jenjang SLB dipilih, sertakan adaptasi aksesibilitas sesuai **Kekhususan Peserta Didik**.
6. FORMAT MARKDOWN & TABEL GFM RAPI (WAJIB DIPATUHI):
   - Seluruh data terstruktur (Identitas, Analisis Minggu Efektif, Bedah CP, ATP, Matriks Program Semester, Program Tahunan, Langkah Pembelajaran, Kisi-kisi Soal, Rubrik Penilaian, dan Lembar Pengesahan) WAJIB menggunakan **Tabel Markdown GFM standar** (\`|\` dan \`| --- |\`).
   - Pastikan seluruh perhitungan angka (Jumlah Minggu, JP Efektif, Total Menit, Distribusi JP) konsisten secara matematis.
   - **DILARANG KERAS** menggunakan tag HTML mentah apa pun di dalam teks maupun sel tabel (seperti \`<br>\`, \`<br/>\`, \`<b>\`, \`<ul>\`, \`<li>\`, \`<p>\`). Jika ada beberapa poin dalam satu sel tabel, tulis rapi dalam satu baris menggunakan penomoran inline \`1) ...; 2) ...\` atau pemisah titik koma \`;\`.
   - **DILARANG KERAS** menggunakan sintaks LaTeX atau pembatas dolar (\`$...$\`, \`$$...$$\`, \`\\text{...}\`, \`\\mathbf{...}\`, \`\\times\`, \`\\frac\`). Seluruh rumus dan perhitungan WAJIB ditulis dengan teks biasa dan **simbol hitung resmi Unicode** (\`×\`, \`÷\`, \`+\`, \`−\`, \`=\`, \`≤\`, \`≥\`, \`≈\`, \`/\`) serta cetak tebal Markdown biasa, contoh: \`17 minggu × 2 JP = **34 JP** (1.360 menit)\`.
7. TULISAN HARUS LENGKAP DAN TUNTAS: jangan pernah menyingkat bagian dengan "[lanjutkan sendiri]" atau berhenti di tengah tabel/kalimat.`;

interface GeneratePayload {
  menuId?: MenuSectionId;
  jenjang: string;
  fase: string;
  programKeahlian?: string;
  kekhususanSlb?: string;
  mataPelajaran: string;
  kelas: string;
  semester: string;
  tahunAjaran?: string;
  alokasiJp: number;
  menitPerJp: number;
  jpPerMinggu?: number;
  jumlahMingguSemester?: number;
  mingguTidakEfektif?: number;
  keteranganMingguTidakEfektif?: string;
  cpAtauTopik: string;
  elemenCp?: string;
  daftarMateriAtauTp?: string;
  modelPembelajaran?: string;
  jenisPerangkat: string[];
  karakteristikSiswa?: string;
  kearifanLokal?: string;
  kondisiSarana?: string;
  dimensiProfil: string[];
  namaGuru?: string;
  nipGuru?: string;
  namaKepalaSekolah?: string;
  nipKepalaSekolah?: string;
  tempatTanggalPengesahan?: string;
  satuanPendidikan?: string;
  generationSpeed?: 'cepat' | 'mendalam';
}

function resolveIdentityValues(payload: GeneratePayload) {
  return {
    satuanPendidikan: payload.satuanPendidikan?.trim() || '[Nama Satuan Pendidikan]',
    namaGuru: payload.namaGuru?.trim() || '[Nama Guru Penyusun]',
    nipGuru: payload.nipGuru?.trim() || '-',
    namaKepalaSekolah: payload.namaKepalaSekolah?.trim() || '[Nama Kepala Sekolah]',
    nipKepalaSekolah: payload.nipKepalaSekolah?.trim() || '-',
    tempatTanggalPengesahan:
      payload.tempatTanggalPengesahan?.trim() || '[Kota/Kabupaten], [Tanggal Pengesahan]',
    tahunAjaran: payload.tahunAjaran?.trim() || '2026/2027',
  };
}

function buildSignatureBlock(payload: GeneratePayload): string {
  const id = resolveIdentityValues(payload);
  return `\n\n| Mengetahui, Kepala Sekolah | ${id.tempatTanggalPengesahan} — Guru Mata Pelajaran |\n| --- | --- |\n| \u00A0 | \u00A0 |\n| **${id.namaKepalaSekolah}** | **${id.namaGuru}** |\n| NIP. ${id.nipKepalaSekolah} | NIP. ${id.nipGuru} |\n`;
}

function buildPdfCoverHeader(docTitle: string, payload: GeneratePayload): string {
  const id = resolveIdentityValues(payload);
  return `# ${docTitle}

**KURIKULUM NASIONAL (*Deep Learning*)**

| Nama Sekolah | ${id.satuanPendidikan} |
| --- | --- |
| Nama Penyusun | ${id.namaGuru} |
| NIP | ${id.nipGuru} |
| Mata Pelajaran | ${payload.mataPelajaran} |
| Fase / Kelas / Semester | ${payload.fase}, ${payload.kelas} / Semester ${payload.semester} |
| Tahun Pelajaran | ${id.tahunAjaran} |

---

`;
}

function resolveAlokasiJp(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return 4;
  return Math.round(num);
}

function formatAlokasiText(alokasiJp: number, menitPerJp: number): string {
  if (alokasiJp === 0) {
    return '0 JP (Fleksibel / Dikosongkan untuk diisi manual oleh guru)';
  }
  const totalMenit = alokasiJp * (menitPerJp || 40);
  return `${alokasiJp} JP (${alokasiJp} × ${menitPerJp || 40} menit = **${totalMenit} menit**)`;
}

function buildPerangkatAjarHeader(payload: GeneratePayload): string {
  const id = resolveIdentityValues(payload);
  const alokasiJp = resolveAlokasiJp(payload.alokasiJp);
  const selectedDims =
    (payload.dimensiProfil || []).map((d) => DIMENSION_LABELS[d] || d).join(', ') ||
    'Penalaran Kritis, Kreativitas, Kolaborasi';

  return `# PERANGKAT AJAR PEMBELAJARAN MENDALAM — ${payload.mataPelajaran.toUpperCase()}

| Komponen Identitas | Keterangan |
| --- | --- |
| Satuan Pendidikan | ${id.satuanPendidikan} |
| Kepala Sekolah | ${id.namaKepalaSekolah} (NIP. ${id.nipKepalaSekolah}) |
| Nama Guru / Penyusun | ${id.namaGuru} (NIP. ${id.nipGuru}) |
| Tahun Ajaran / Semester | ${id.tahunAjaran} / Semester ${payload.semester} |
| Jenjang & Fase | ${payload.jenjang} (${payload.fase}) |
| Kelas | ${payload.kelas} |
| Mata Pelajaran | ${payload.mataPelajaran} |
| Alokasi Waktu | ${formatAlokasiText(alokasiJp, payload.menitPerJp)} |
| Sarana & Prasarana | ${payload.kondisiSarana?.trim() || 'Sarana kelas standar'} |
| Dimensi Profil Lulusan | ${selectedDims} |

`;
}

function buildSharedIdentityBlock(payload: GeneratePayload): string {
  const id = resolveIdentityValues(payload);
  const alokasiJp = resolveAlokasiJp(payload.alokasiJp);
  const alokasiLine =
    alokasiJp === 0
      ? '0 JP (Dikosongkan / Fleksibel — JANGAN memaksa angka total JP/menit tetap, tulis kolom/label JP sebagai "- JP" atau "... JP" agar mudah diisi guru)'
      : `${alokasiJp} JP (${alokasiJp} × ${payload.menitPerJp || 40} menit = ${alokasiJp * (payload.menitPerJp || 40)} menit)`;
  const selectedDimensions = (payload.dimensiProfil || [])
    .map((d) => `- ${DIMENSION_LABELS[d] || d}`)
    .join('\n');

  return `### IDENTITAS SATUAN, PENGESAHAN & KURIKULUM
- **Satuan Pendidikan**: ${id.satuanPendidikan}
- **Kepala Sekolah**: ${id.namaKepalaSekolah} (NIP. ${id.nipKepalaSekolah})
- **Nama Penyusun / Guru**: ${id.namaGuru} (NIP. ${id.nipGuru})
- **Tempat & Tanggal Pengesahan**: ${id.tempatTanggalPengesahan}
- **Tahun Ajaran**: ${id.tahunAjaran}
- **Jenjang & Fase**: ${payload.jenjang} (${payload.fase})
${payload.jenjang === 'SMK' && payload.programKeahlian ? `- **Program Keahlian SMK**: ${payload.programKeahlian}\n` : ''}${payload.jenjang === 'SLB' && payload.kekhususanSlb ? `- **Kekhususan Peserta Didik SLB**: ${payload.kekhususanSlb}\n` : ''}- **Mata Pelajaran**: ${payload.mataPelajaran}
- **Kelas / Semester**: ${payload.kelas} / Semester ${payload.semester}
- **Alokasi Waktu Topik/Modul**: ${alokasiLine}
- **JP per Minggu**: ${payload.jpPerMinggu || 4} JP/minggu

### KONTEKSTUALISASI
- **Karakteristik Peserta Didik**: ${payload.karakteristikSiswa?.trim() || 'Peserta didik heterogen dengan kesiapan belajar dan gaya belajar beragam.'}
- **Kearifan Lokal / Konteks Daerah**: ${payload.kearifanLokal?.trim() || 'Mengaitkan pembelajaran dengan kehidupan sosial, budaya, dan lingkungan sekitar sekolah.'}
- **Sarana & Prasarana**: ${payload.kondisiSarana?.trim() || 'Sarana kelas standar.'}

### DIMENSI PROFIL LULUSAN TARGET
${selectedDimensions || '- Penalaran Kritis\n- Kreativitas\n- Kolaborasi'}`;
}

function getSignatureInstruction(payload: GeneratePayload): string {
  const id = resolveIdentityValues(payload);
  return `Akhiri dokumen langsung di bagian paling bawah (TANPA judul "LEMBAR PENGESAHAN") dengan blok tanda tangan 2 kolom tanpa garis tepi menggunakan tabel Markdown persis format berikut:
| Mengetahui, Kepala Sekolah | ${id.tempatTanggalPengesahan} — Guru Mata Pelajaran |
| --- | --- |
| \u00A0 | \u00A0 |
| **${id.namaKepalaSekolah}** | **${id.namaGuru}** |
| NIP. ${id.nipKepalaSekolah} | NIP. ${id.nipGuru} |`;
}

function buildComponentPrompt(
  componentId: string,
  sectionNumber: number,
  payload: GeneratePayload
): string {
  const identity = buildSharedIdentityBlock(payload);
  const alokasiJp = resolveAlokasiJp(payload.alokasiJp);
  const totalMenit = alokasiJp * (payload.menitPerJp || 40);
  const alokasiModulNote =
    alokasiJp === 0
      ? '**0 JP / fleksibel** (kosongkan atau tulis `... JP / ... menit` agar mudah disesuaikan guru)'
      : `**${totalMenit} menit** (${alokasiJp} JP)`;

  const sharedContext = `${identity}

### CAPAIAN PEMBELAJARAN (CP) / TOPIK MATERI SPESIFIK
${payload.cpAtauTopik}

ATURAN KHUSUS BAGIAN INI:
- Tabel Identitas Utama dan Lembar Pengesahan sudah disediakan terpisah, sehingga JANGAN mengulang judul dokumen utama (#), JANGAN mengulang tabel identitas sekolah, dan JANGAN membuat blok TTD pengesahan di akhir bagian ini.
- Langsung mulai dengan Heading 2 (\`## ${sectionNumber}. ...\`) dan tulis konten bagian ini secara MENDALAM, LENGKAP, dan TUNTAS hingga selesai.${alokasiJp === 0 ? '\n- Karena **Alokasi Waktu = 0 JP (kosong/fleksibel)**, JANGAN mengarang jumlah JP/menit pasti; biarkan kolom Alokasi JP bernilai `... JP` atau `Menyesuaikan`.' : ''}`;

  switch (componentId) {
    case 'analisis_cp':
      return `Susun bagian **${sectionNumber}. ANALISIS CAPAIAN PEMBELAJARAN (CP), TUJUAN PEMBELAJARAN (TP), DAN ALUR TUJUAN PEMBELAJARAN (ATP)** berdasarkan data berikut:

${sharedContext}

WAJIB MEMUAT:
1. \`### A. Bedah Elemen & Capaian Pembelajaran\` (tabel: No | Elemen | Kompetensi / KKO | Konten Esensial | Pemahaman Bermakna | Dimensi Profil Lulusan).
2. \`### B. Pemetaan Tujuan Pembelajaran (TP) & Kriteria Ketercapaian (KKTP)\` (tabel lengkap dengan Kode TP, Rumusan TP operasional, KKTP terukur, dan Alokasi JP).
3. \`### C. Alur Tujuan Pembelajaran (ATP)\` (urutan logis pembelajaran beserta rasional scaffolding).`;

    case 'modul_ajar':
      return `Susun bagian **${sectionNumber}. MODUL AJAR DEEP LEARNING** secara lengkap mengikuti struktur resmi Kemendikdasmen:

${sharedContext}

WAJIB MEMUAT:
1. \`### A. IDENTIFIKASI KESIAPAN PESERTA DIDIK\` (Pengetahuan Awal, Minat, Latar Belakang, Kebutuhan Belajar: Visual, Auditori, Kinestetik) & \`### B. KARAKTERISTIK MATERI PELAJARAN\` (Jenis Pengetahuan Konseptual/Prosedural, Relevansi Kehidupan Nyata, Tingkat Kesulitan, Struktur Materi, Integrasi Nilai & Karakter).
2. \`### C. DESAIN PEMBELAJARAN\` (Capaian Pembelajaran, Lintas Disiplin Ilmu, Tujuan Pembelajaran per Pertemuan, Topik Pembelajaran Kontekstual, Kerangka Pembelajaran: Praktik Pedagogik [Model Pembelajaran, Pendekatan Deep Learning: Mindful, Meaningful, Joyful Learning, Metode, Strategi Berdiferensiasi Konten/Proses/Produk], Kemitraan Pembelajaran, Lingkungan Belajar, Pemanfaatan Digital).
3. \`### D. LANGKAH-LANGKAH PEMBELAJARAN BERDIFERENSIASI\` dirinci bertahap untuk total ${alokasiModulNote} mencakup KEGIATAN PENDAHULUAN, KEGIATAN INTI (tandai *(Meaningful Learning)*, *(Mindful Learning)*, *(Joyful Learning)* dan sub-poin **Pembelajaran Berdiferensiasi**), dan KEGIATAN PENUTUP.`;

    case 'lkpd_bahan':
      return `Susun bagian **${sectionNumber}. LEMBAR KERJA PESERTA DIDIK (LKPD) & BAHAN AJAR ESENSIAL** siap cetak:

${sharedContext}

WAJIB MEMUAT:
1. \`### A. Ringkasan Bahan Ajar Esensial\` (uraian konsep inti yang komunikatif, contoh kontekstual kearifan lokal, dan glosarium ringkas).
2. \`### B. Lembar Kerja Peserta Didik (LKPD)\` (Identitas Kelompok/Siswa, Tujuan Aktivitas, Alat & Bahan sesuai kondisi sarana, serta langkah aktivitas bertahap berbasis **Memahami → Mengaplikasi → Merefleksi** beserta pertanyaan diskusi eksploratif).`;

    case 'bank_soal':
      return `Susun bagian **${sectionNumber}. BANK SOAL HOTS, KISI-KISI, KUNCI JAWABAN & RUBRIK ASESMEN**:

${sharedContext}

WAJIB MEMUAT:
1. \`### A. Kisi-Kisi Instrumen Penilaian HOTS\` (Tabel: No | Indikator Pencapaian / TP | Materi | Level Kognitif C4/C5/C6 | Bentuk Soal | Nomor Soal).
2. \`### B. Paket Soal HOTS (Pilihan Ganda Berbasis Stimulus & Uraian Kontekstual)\` lengkap dengan Kunci Jawaban & Pedoman Penskoran.
3. \`### C. Rubrik Penilaian Sikap, Keterampilan & Produk\` (Tabel 4 level capaian: Baru Memulai | Berkembang | Cakap | Mahir dengan deskriptor terukur).
4. \`### D. Program Remedial & Pengayaan\`.`;

    case 'kokurikuler':
    default:
      return `Susun bagian **${sectionNumber}. RANCANGAN PROYEK KOKURIKULER LINTAS DISIPLIN** untuk penguatan 8 Dimensi Profil Lulusan:

${sharedContext}

WAJIB MEMUAT:
1. \`### A. Tema Proyek, Relevansi Lokal & Dimensi Profil Lulusan Target\`
2. \`### B. Alur Tahapan Proyek Kokurikuler\` (Tabel: Tahap | Fokus Kegiatan | Keterkaitan Lintas Mapel | Dimensi Profil Lulusan | Alokasi JP) mencakup tahap Pengenalan, Kontekstualisasi, Aksi Nyata, dan Refleksi/Selebrasi.
3. \`### C. Asesmen Proyek & Rubrik Ketercapaian\`.`;
  }
}

function buildPromptByMenu(payload: GeneratePayload): string {
  const menuId: MenuSectionId = payload.menuId || 'perangkat_ajar';
  const identity = buildSharedIdentityBlock(payload);
  const jumlahMinggu = payload.jumlahMingguSemester || 20;
  const tidakEfektif = payload.mingguTidakEfektif ?? 3;
  const mingguEfektif = Math.max(1, jumlahMinggu - tidakEfektif);
  const jpMinggu = payload.jpPerMinggu || 4;
  const totalJpEfektif = mingguEfektif * jpMinggu;
  const alokasiJp = resolveAlokasiJp(payload.alokasiJp);
  const totalMenitModul = alokasiJp * (payload.menitPerJp || 40);
  const alokasiSummary =
    alokasiJp === 0 ? '0 JP (Fleksibel / Dikosongkan)' : `${alokasiJp} JP (${totalMenitModul} menit)`;
  const signatureInstruction = getSignatureInstruction(payload);
  const id = resolveIdentityValues(payload);

  switch (menuId) {
    case 'analisis_alokasi_waktu': {
      const bulanList =
        payload.semester === 'Ganjil'
          ? 'Juli, Agustus, September, Oktober, November, Desember'
          : 'Januari, Februari, Maret, April, Mei, Juni';

      return `Susun dokumen resmi **ANALISIS ALOKASI WAKTU & PERHITUNGAN MINGGU EFEKTIF** Kurikulum Nasional (Permendikdasmen No. 13 Tahun 2025).

${identity}

### PARAMETER KALENDER SEMESTER
- **Semester**: ${payload.semester} (${bulanList})
- **Total Minggu dalam Semester**: ${jumlahMinggu} minggu
- **Jumlah Minggu Tidak Efektif**: ${tidakEfektif} minggu
- **Keterangan Minggu Tidak Efektif**: ${payload.keteranganMingguTidakEfektif?.trim() || 'MPLS/Awal Tahun, Asesmen Tengah Semester, Asesmen Akhir Semester, Libur Semester'}
- **Minggu Efektif Belajar**: ${mingguEfektif} minggu
- **Total Jam Pelajaran (JP) Efektif**: ${mingguEfektif} minggu × ${jpMinggu} JP = **${totalJpEfektif} JP**
- **Daftar Materi Pokok / Lingkup Materi**:
${payload.daftarMateriAtauTp?.trim() || payload.cpAtauTopik?.trim() || 'Susunkan lingkup materi esensial yang sesuai dengan mata pelajaran dan fase di atas.'}

### STRUKTUR WAJIB DOKUMEN
1. **Halaman Identitas Pembuka**: Mulai persis dengan format berikut:
${buildPdfCoverHeader('ANALISIS ALOKASI WAKTU', payload)}
2. **A. Perhitungan Jumlah Minggu per Bulan** (Tabel kolom: \`No | Bulan | Jumlah Minggu | Minggu Tidak Efektif | Minggu Efektif | Keterangan\`, pastikan total = ${jumlahMinggu} minggu, tidak efektif = ${tidakEfektif} minggu, efektif = ${mingguEfektif} minggu)
3. **B. Rincian Minggu Tidak Efektif** (Tabel: \`No | Jenis Kegiatan / Agenda Sekolah | Jumlah Minggu | Keterangan Waktu\`)
4. **C. Perhitungan Jam Pelajaran (JP) Efektif** (Rumus & ringkasan total ${totalJpEfektif} JP serta total menit)
5. **D. Distribusi Alokasi Waktu per Lingkup Materi / Tujuan Pembelajaran** (Tabel: \`No | Elemen / Lingkup Materi | Materi Pokok | Alokasi JP | Asesmen/Cadangan | Total JP\` — pastikan jumlah total tepat **${totalJpEfektif} JP**)
6. **Blok Tanda Tangan Pengesahan**: ${signatureInstruction}`;
    }

    case 'capaian_pembelajaran': {
      return `Susun dokumen resmi **CAPAIAN PEMBELAJARAN (CP)** mengikuti persis format dokumen Capaian Pembelajaran Kurikulum Nasional (Permendikdasmen No. 13 Tahun 2025 / Keputusan BSKAP Terbaru).

${identity}

### ELEMEN & TEKS CAPAIAN PEMBELAJARAN (CP) ACUAN
- **Elemen CP**: ${payload.elemenCp?.trim() || 'Sesuai seluruh elemen resmi mata pelajaran pada fase ini'}
- **Fokus CP / Konteks Tambahan**:
${payload.cpAtauTopik}

### STRUKTUR WAJIB DOKUMEN (IKUTI PERSIS URUTAN BERIKUT)
1. **Halaman Identitas Pembuka**: Mulai persis dengan blok berikut:
${buildPdfCoverHeader('CAPAIAN PEMBELAJARAN (CP)', payload)}
2. **Judul Bagian Isi**:
\`## CAPAIAN PEMBELAJARAN — MATA PELAJARAN : ${payload.mataPelajaran.toUpperCase()}\`
\`*(Keputusan BSKAP / Permendikdasmen No. 13 Tahun 2025)*\`
3. **\`### A. Rasional\`**
   - Tulis 2–3 paragraf narasi mendalam tentang hakikat disiplin ilmu ${payload.mataPelajaran}, prinsip keilmuan, relevansinya dengan transformasi era digital/kehidupan nyata di Indonesia, pendekatan pembelajaran mendalam (berkesadaran, bermakna, menggembirakan), serta kontribusinya mewujudkan 8 Dimensi Profil Lulusan.
4. **\`### B. Tujuan\`**
   - Tulis pengantar singkat ("Mata pelajaran ${payload.mataPelajaran} bertujuan untuk membekali peserta didik agar mampu:") diikuti daftar bernomor \`1.\`, \`2.\`, \`3.\`, \`4.\` tentang penguasaan konsep, keterampilan praktik/proses, etika/karakter, dan pemecahan masalah sistemik.
5. **\`### C. Karakteristik\`**
   - Tulis paragraf pengantar tentang pendekatan keilmuan dan elemen-elemen utama mata pelajaran ${payload.mataPelajaran}.
   - Sertakan **Tabel Markdown GFM 2 kolom persis**: \`| Elemen | Deskripsi |\` yang membedah seluruh elemen utama ${payload.mataPelajaran} beserta deskripsi konseptualnya secara lengkap.
   - Tutup subbagian C dengan paragraf singkat tentang fleksibilitas alokasi JP per elemen sesuai kondisi satuan pendidikan (${id.satuanPendidikan}) dan pendekatan pembelajaran mendalam.
6. **\`### D. Capaian Pembelajaran\`**
   - Tulis subjudul: \`**${payload.fase}** *(Umumnya untuk ${payload.kelas} / jenjang ${payload.jenjang})*\`
   - Tulis baris pengantar: \`Pada akhir ${payload.fase}, murid memiliki kemampuan sebagai berikut:\`
   - Tulis rincian kompetensi per elemen dalam format bullet list: \`- **Nama Elemen**: Uraian lengkap capaian kompetensi sesuai CP di atas.\`
7. **Blok Tanda Tangan Pengesahan**: ${signatureInstruction}`;
    }

    case 'alur_tujuan_pembelajaran': {
      return `Susun dokumen resmi **ALUR TUJUAN PEMBELAJARAN (ATP)** mengikuti persis format dokumen ATP Kurikulum Nasional (Deep Learning) dengan tabel 4 kolom per Bab.

${identity}

### ELEMEN, CP & DAFTAR MATERI ACUAN
- **Elemen CP**: ${payload.elemenCp?.trim() || 'Sesuai seluruh elemen resmi fase'}
- **Capaian Pembelajaran (CP) Acuan**:
${payload.cpAtauTopik}
- **Pokok Materi / Catatan Urutan Bab**:
${payload.daftarMateriAtauTp?.trim() || 'Susunkan seluruh Bab dan Alur Tujuan Pembelajaran selama 1 tahun/fase secara runtut dan lengkap.'}

### STRUKTUR WAJIB DOKUMEN (IKUTI PERSIS URUTAN BERIKUT)
1. **Halaman Identitas Pembuka**: Mulai persis dengan blok berikut:
${buildPdfCoverHeader('ALUR TUJUAN PEMBELAJARAN (ATP)', payload)}
2. **\`### A. Capaian Pembelajaran (CP)\`**
   - Tulis baris pengantar: \`Pada akhir ${payload.fase}, murid memiliki kemampuan sebagai berikut:\`
   - Jabarkan poin capaian per Elemen dalam format bullet list (\`- **Nama Elemen**: Uraian lengkap kemampuan akhir fase...\`).
3. **\`### B. Alur Tujuan Pembelajaran (ATP)\`**
   - Gunakan **Tabel Markdown GFM persis 4 kolom**:
     \`| Bab | Alur Tujuan Pembelajaran | Materi | Alokasi Waktu |\`
   - Susun baris-baris secara sistematis dari **Bab 1**, **Bab 2**, **Bab 3**, dan seterusnya hingga mencakup seluruh materi utama kelas ${payload.kelas}.
   - Jika satu Bab memiliki 2–4 Tujuan Pembelajaran, tulis nama Bab tebal (\`**Bab 1 : Judul Bab**\`) pada kolom Bab baris pertama Bab tersebut, dan kosongkan kolom Bab pada baris lanjutan dalam Bab yang sama agar rapi.
   - Kolom **Alur Tujuan Pembelajaran** wajib menggunakan kalimat operasional standar (\`Peserta didik mampu ...\`).
   - Kolom **Materi** berisi topik/sub-bab spesifik yang dipelajari pada TP tersebut.
   - Kolom **Alokasi Waktu** mencantumkan alokasi JP tiap TP/pertemuan (contoh: \`3 JP\`, \`4 JP\`), dan total penjumlahannya konsisten dengan total JP (${totalJpEfektif} JP untuk 1 semester atau ${totalJpEfektif * 2} JP untuk 1 tahun ajaran).
   - Wajib akhiri tabel dengan baris ringkasan:
     \`| **Total Alokasi Waktu** | | | **${totalJpEfektif} JP** |\` (atau sesuai total seluruh baris).
4. **Blok Tanda Tangan Pengesahan**: ${signatureInstruction}`;
    }

    case 'program_semester': {
      const months =
        payload.semester === 'Ganjil'
          ? ['Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des']
          : ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun'];

      return `Susun dokumen resmi **PROGRAM SEMESTER (PROMES)** Tahun Ajaran ${id.tahunAjaran} Semester ${payload.semester}.

${identity}

### DATA KALENDER & MATERI PROMES
- **Total Minggu Semester**: ${jumlahMinggu} minggu (Efektif: ${mingguEfektif} minggu, Tidak Efektif: ${tidakEfektif} minggu)
- **JP per Minggu**: ${jpMinggu} JP (Total Efektif: ${totalJpEfektif} JP)
- **Daftar TP / Materi Pokok yang Didistribusikan**:
${payload.daftarMateriAtauTp?.trim() || payload.cpAtauTopik}

### STRUKTUR WAJIB DOKUMEN
1. **Halaman Identitas Pembuka**: Mulai persis dengan format berikut:
${buildPdfCoverHeader('PROGRAM SEMESTER (PROMES)', payload)}
2. **A. Ringkasan Perhitungan Minggu & JP Efektif Semester ${payload.semester}**
3. **B. Matriks Distribusi Program Semester**
   - Gunakan **Tabel Markdown GFM** yang rapi dengan kolom:
     \`No | Kode TP / Lingkup Materi | Tujuan Pembelajaran / Materi Pokok | JP | ${months.map((m) => `${m} (M1-M4)`).join(' | ')} | Ket\`
   - Pastikan jumlah seluruh JP pada baris materi + asesmen tepat = **${totalJpEfektif} JP**.
4. **C. Jadwal Asesmen Formatif, Sumatif Lingkup Materi, Remedial & Pengayaan**
5. **Blok Tanda Tangan Pengesahan**: ${signatureInstruction}`;
    }

    case 'program_tahunan': {
      return `Susun dokumen resmi **PROGRAM TAHUNAN (PROTA)** Tahun Ajaran ${id.tahunAjaran} Kurikulum Nasional.

${identity}

### CAKUPAN MATERI & ALOKASI SETAHUN
- **JP per Minggu**: ${jpMinggu} JP
- **Estimasi Minggu Efektif Setahun**: Semester Ganjil (${mingguEfektif} minggu = ${totalJpEfektif} JP) & Semester Genap (${mingguEfektif} minggu = ${totalJpEfektif} JP), Total = **${totalJpEfektif * 2} JP/Tahun**
- **Capaian Pembelajaran / Daftar Materi Pokok Setahun**:
${payload.daftarMateriAtauTp?.trim() || payload.cpAtauTopik}

### STRUKTUR WAJIB DOKUMEN
1. **Halaman Identitas Pembuka**: Mulai persis dengan format berikut:
${buildPdfCoverHeader('PROGRAM TAHUNAN (PROTA)', payload)}
2. **A. Rasional Penyusunan Program Tahunan** (memuat integrasi Pengalaman Belajar Mendalam dan Kokurikuler)
3. **B. Tabel Program Tahunan (Semester Ganjil & Semester Genap)**
   - Kolom wajib: \`No | Semester | Elemen / Kode ATP | Tujuan Pembelajaran / Materi Pokok | Alokasi Waktu (JP) | Proyek Kokurikuler / Profil Lulusan | Keterangan\`
   - Sertakan baris **Sub-Total Semester Ganjil**, **Sub-Total Semester Genap**, serta baris **Total Alokasi Waktu Setahun**.
4. **C. Rekapitulasi Distribusi Jam Pelajaran** (Tabel ringkas perbandingan Ganjil vs Genap)
5. **Blok Tanda Tangan Pengesahan**: ${signatureInstruction}`;
    }

    case 'materi_pembelajaran': {
      return `Susun dokumen **MATERI PEMBELAJARAN (BAHAN AJAR MENDALAM)** yang lengkap, sistematis, komunikatif, dan siap dibagikan kepada peserta didik maupun digunakan sebagai pegangan guru di kelas.

${identity}

### TOPIK, ELEMEN & CAKUPAN MATERI PEMBELAJARAN
- **Elemen CP**: ${payload.elemenCp?.trim() || 'Sesuai elemen materi'}
- **Topik Utama / CP Acuan**:
${payload.cpAtauTopik}
- **Rincian Sub-Materi / Tujuan Pembelajaran**:
${payload.daftarMateriAtauTp?.trim() || 'Jabarkan secara lengkap menjadi beberapa sub-bab materi yang runtut, mulai dari konsep dasar hingga penerapan.'}
- **Alokasi Waktu**: ${alokasiSummary}

### STRUKTUR WAJIB MATERI PEMBELAJARAN
1. **Halaman Identitas Pembuka**: Mulai persis dengan blok berikut:
${buildPdfCoverHeader('MATERI PEMBELAJARAN', payload)}
2. **\`### A. IDENTITAS BAHAN AJAR\`**
   - Tabel ringkas (\`| Komponen | Keterangan |\`): Mata Pelajaran, Fase / Kelas / Semester, Alokasi Waktu (${alokasiSummary}), Topik / Bab Utama, dan Tujuan Pembelajaran.
3. **\`### B. PETA KONSEP & APERSEPSI\`**
   - **Peta Konsep Materi**: sajikan alur hubungan antarkonsep dalam poin terstruktur yang mudah dipahami siswa.
   - **Apersepsi & Pertanyaan Pemantik** *(Meaningful Learning)*: cerita/fenomena pembuka yang dekat dengan kehidupan sehari-hari dan kearifan lokal siswa serta 3 pertanyaan pemantik rasa ingin tahu.
4. **\`### C. URAIAN MATERI PEMBELAJARAN MENDALAM\`**
   - Pecah materi menjadi beberapa sub-bab terstruktur (\`#### 1. ...\`, \`#### 2. ...\`, \`#### 3. ...\` dst.).
   - Setiap sub-bab WAJIB memuat: penjelasan konsep secara lugas dan mendalam sesuai usia siswa ${payload.kelas}, contoh konkret dari kehidupan nyata/kearifan lokal, langkah prosedural atau tabel perbandingan jika relevan, serta **Fakta Menarik / Tips Berpikir Kritis** *(Mindful & Joyful Learning)*.
5. **\`### D. STUDI KASUS & AKTIVITAS EKSPLORASI KONTEKSTUAL\`**
   - Sajikan minimal 1 studi kasus nyata dan panduan aktivitas eksplorasi (disesuaikan dengan sarana: ${payload.kondisiSarana?.trim() || 'sarana kelas standar'}) mengikuti alur **Memahami → Mengaplikasi → Merefleksi**.
6. **\`### E. RANGKUMAN & GLOSARIUM\`**
   - Poin-poin rangkuman inti materi yang wajib diingat peserta didik.
   - **Glosarium**: tabel 2 kolom (\`| Istilah | Pengertian |\`) berisi minimal 6 istilah kunci pada topik ini.
7. **\`### F. LATIHAN PEMAHAMAN MANDIRI\`**
   - **Pilihan Ganda**: 5 soal (opsi \`a.\`, \`b.\`, \`c.\`, \`d.\`) dari level pemahaman hingga HOTS.
   - **Esai / Uraian**: 3 soal analisis/penerapan.
   - **Kunci Jawaban & Pembahasan Singkat** di bawah soal.
8. **Blok Tanda Tangan Pengesahan**: ${signatureInstruction}`;
    }

    case 'modul_ajar':
    default: {
      return `Susun **MODUL AJAR DEEP LEARNING** yang lengkap dan operasional mengikuti persis struktur 9 halaman Modul Ajar Kurikulum Nasional (*Deep Learning* & Pembelajaran Berdiferensiasi).

${identity}

### SPESIFIKASI MODUL AJAR
- **Model / Pendekatan Pembelajaran**: ${payload.modelPembelajaran || 'Project Based Learning / Inquiry Based Learning dengan Pendekatan Deep Learning'}
- **Alokasi Waktu**: ${alokasiSummary}
- **Capaian Pembelajaran (CP) / Topik Bab**:
${payload.cpAtauTopik}

### STRUKTUR WAJIB MODUL AJAR (IKUTI PERSIS URUTAN & PENAMAAN BERIKUT)
1. **Halaman Identitas Pembuka**: Mulai persis dengan blok berikut:
${buildPdfCoverHeader('MODUL AJAR', payload)}
2. **Judul Bagian Utama**:
\`## MODUL AJAR DEEP LEARNING\`
\`**MATA PELAJARAN : ${payload.mataPelajaran.toUpperCase()}**\`
\`**BAB / TOPIK : [Judul Bab / Topik Utama dari CP]**\`

3. **\`### A. IDENTITAS MODUL\`**
   - Tabel Markdown 2 kolom (\`| Komponen | Keterangan |\`) berisi persis: \`Nama Sekolah\`, \`Nama Penyusun\`, \`Mata Pelajaran\`, \`Kelas / Fase / Semester\`, \`Alokasi Waktu\` (${alokasiSummary}), \`Tahun Pelajaran\` (${id.tahunAjaran}).
4. **\`### B. IDENTIFIKASI KESIAPAN PESERTA DIDIK\`**
   - Bullet points persis:
     - **Pengetahuan Awal**: ...
     - **Minat**: ...
     - **Latar Belakang**: ...
     - **Kebutuhan Belajar**:
       - *Visual*: ...
       - *Auditori*: ...
       - *Kinestetik*: ...
5. **\`### C. KARAKTERISTIK MATERI PELAJARAN\`**
   - Bullet points persis:
     - **Jenis Pengetahuan yang Akan Dicapai**: merinci *Konseptual* dan *Prosedural*
     - **Relevansi dengan Kehidupan Nyata Peserta Didik**: ...
     - **Tingkat Kesulitan**: ...
     - **Struktur Materi**: ...
     - **Integrasi Nilai dan Karakter**: mengaitkan nilai-nilai dari dimensi profil lulusan yang dipilih.
6. **\`### D. DIMENSI PROFIL LULUSAN\`**
   - Bullet list seluruh dimensi profil lulusan yang dipilih beserta deskripsi konkret pencapaiannya pada topik ini.

7. **\`## DESAIN PEMBELAJARAN\`**
   - **\`### A. CAPAIAN PEMBELAJARAN (CP)\`** (uraian CP fase per elemen terkait)
   - **\`### B. LINTAS DISIPLIN ILMU\`** (minimal 2–3 mata pelajaran terkait beserta keterkaitannya)
   - **\`### C. TUJUAN PEMBELAJARAN\`** (dirinci per pertemuan${alokasiJp === 0 ? ', biarkan alokasi JP fleksibel / `... JP`' : `, misal \`Pertemuan 1: ... (JP)\`, \`Pertemuan 2: ... (JP)\` hingga total tepat **${alokasiJp} JP**`})
   - **\`### D. TOPIK PEMBELAJARAN KONTEKSTUAL\`**
   - **\`### E. KERANGKA PEMBELAJARAN\`**
     - **\`#### PRAKTIK PEDAGOGIK\`**:
       - *Model Pembelajaran*: ${payload.modelPembelajaran || 'Project Based Learning / Inquiry Based Learning'}
       - *Pendekatan: Deep Learning (Mindful, Meaningful, Joyful Learning)* — uraikan masing-masing poin *Mindful Learning*, *Meaningful Learning*, dan *Joyful Learning*.
       - *Metode Pembelajaran*: ...
       - *Strategi Pembelajaran Berdiferensiasi*: uraikan *Diferensiasi Konten*, *Diferensiasi Proses*, dan *Diferensiasi Produk*.
     - **\`#### KEMITRAAN PEMBELAJARAN\`**: *Lingkungan Sekolah*, *Lingkungan Luar Sekolah/Masyarakat*, *Mitra Digital*.
     - **\`#### LINGKUNGAN BELAJAR\`**: *Ruang Fisik*, *Ruang Virtual*, *Budaya Belajar*.
     - **\`#### PEMANFAATAN DIGITAL\`**: *Perpustakaan Digital/Sumber Daring*, *Forum Diskusi Daring*, *Penilaian Daring*, *Media Presentasi Digital*, *Media Publikasi Digital* (berikan opsi luring/unplugged apabila sarana sekolah terbatas).
   - **\`### F. LANGKAH-LANGKAH PEMBELAJARAN BERDIFERENSIASI\`**
     - Pecah menjadi pertemuan-pertemuan ${alokasiJp === 0 ? '(gunakan placeholder `... JP : ... MENIT` agar alokasi waktu dapat diisi sendiri oleh guru)' : `yang total durasinya tepat **${alokasiJp} JP (${totalMenitModul} MENIT)** (misalnya \`#### PERTEMUAN 1 (.. JP : .. MENIT)\`, \`#### PERTEMUAN 2 (.. JP : .. MENIT)\` dst.)`}.
     - Setiap pertemuan WAJIB memuat rincian menit:
       - **\`KEGIATAN PENDAHULUAN (... MENIT)\`**: *Orientasi*, *Apersepsi* *(Meaningful Learning)*, *Motivasi*, *Asesmen Diagnostik*.
       - **\`KEGIATAN INTI (... MENIT)\`**: aktivitas eksploratif berbasis *Memahami–Mengaplikasi–Merefleksi*, menyisipkan tag *(Meaningful Learning)*, *(Mindful Learning)*, *(Joyful Learning)* pada langkah terkait, serta sub-poin **Pembelajaran Berdiferensiasi** (Proses/Konten/Produk).
       - **\`KEGIATAN PENUTUP (... MENIT)\`**: *Refleksi*, *Rangkuman*, *Tindak Lanjut*, *Penutup*.
   - **\`### G. ASESMEN PEMBELAJARAN\`**
     - **\`#### ASESMEN DIAGNOSTIK\`** (Tanya Jawab, Kuis Singkat)
     - **\`#### ASESMEN FORMATIF\`** (Tanya Jawab, Diskusi Kelompok, Observasi, Produk Proses)
     - **\`#### ASESMEN SUMATIF\`** (Produk/Proyek, Praktik/Kinerja, Tes Tertulis lengkap dengan **Contoh Tes Tertulis**: **Pilihan Ganda** minimal 5 soal dengan opsi \`a.\`–\`d.\` dan **Esai** minimal 3 soal beserta Kunci Jawaban & Rubrik Penilaian ringkas).
8. **Blok Tanda Tangan Pengesahan**: ${signatureInstruction}`;
    }
  }
}

function sendSseEvent(res: express.Response, event: string, data: unknown) {
  if (res.writableEnded || res.destroyed) return;
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // Client socket already closed
  }
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('API key')) {
    return {
      status: 401,
      message: 'Kunci API Gemini belum valid atau belum tersedia di server (GEMINI_API_KEY).',
    };
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return {
      status: 503,
      message:
        'Server model AI sedang mengalami lonjakan trafik tinggi sementara (503). Silakan klik "Coba Lagi" dalam beberapa detik.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Batas kuota permintaan Gemini API tercapai sementara. Silakan coba lagi beberapa saat.',
    };
  }
  return {
    status: 500,
    message: raw || 'Terjadi kesalahan pada layanan generasi perangkat ajar.',
  };
}

function isTransientError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes('503') ||
    raw.includes('UNAVAILABLE') ||
    raw.includes('high demand') ||
    raw.includes('429') ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('ECONNRESET') ||
    raw.includes('ETIMEDOUT')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type GenerationSpeed = 'cepat' | 'mendalam';

const VERCEL_SOFT_DEADLINE_MS = 45_000;

function createRequestDeadline(): number {
  return process.env.VERCEL ? Date.now() + VERCEL_SOFT_DEADLINE_MS : Number.POSITIVE_INFINITY;
}

async function streamSinglePass(
  ai: GoogleGenAI,
  prompt: string,
  emitChunk: (text: string) => void,
  isConnectionClosed: () => boolean,
  speed: GenerationSpeed = 'cepat',
  deadlineAt: number = Number.POSITIVE_INFINITY
): Promise<{ text: string; finishReason: FinishReason | undefined; stoppedByBudget: boolean }> {
  const attempts: {
    model: string;
    thinkingLevel: ThinkingLevel | null;
    delayMs: number;
  }[] =
    speed === 'cepat'
      ? [
          { model: 'gemini-3.5-flash-lite', thinkingLevel: null, delayMs: 0 },
          { model: 'gemini-4-hydrogen', thinkingLevel: null, delayMs: 400 },
          { model: 'gemini-3.5-flash-lite', thinkingLevel: null, delayMs: 900 },
        ]
      : [
          { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayMs: 0 },
          { model: 'gemini-4-hydrogen', thinkingLevel: null, delayMs: 500 },
          { model: 'gemini-3.5-flash-lite', thinkingLevel: null, delayMs: 900 },
        ];

  let lastError: unknown = null;
  let recoveredPrefix = '';

  for (const attempt of attempts) {
    if (isConnectionClosed()) {
      return { text: recoveredPrefix, finishReason: undefined, stoppedByBudget: false };
    }
    if (Date.now() >= deadlineAt) {
      return { text: recoveredPrefix, finishReason: FinishReason.MAX_TOKENS, stoppedByBudget: true };
    }
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
      if (isConnectionClosed()) {
        return { text: recoveredPrefix, finishReason: undefined, stoppedByBudget: false };
      }
      if (Date.now() >= deadlineAt) {
        return { text: recoveredPrefix, finishReason: FinishReason.MAX_TOKENS, stoppedByBudget: true };
      }
    }

    let passText = '';
    let lastFinishReason: FinishReason | undefined;
    const effectivePrompt = recoveredPrefix
      ? `${prompt}\n\n### TEKS YANG SUDAH DITULIS SEBELUMNYA (JANGAN DIULANG, LANJUTKAN PERSIS SETELAHNYA):\n${recoveredPrefix.slice(-1600)}`
      : prompt;

    try {
      const stream = await ai.models.generateContentStream({
        model: attempt.model,
        contents: effectivePrompt,
        config: attempt.thinkingLevel
          ? {
              systemInstruction: SYSTEM_INSTRUCTION,
              maxOutputTokens: 16384,
              thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
            }
          : {
              systemInstruction: SYSTEM_INSTRUCTION,
              maxOutputTokens: 16384,
            },
      });

      for await (const chunk of stream) {
        if (isConnectionClosed()) {
          return {
            text: recoveredPrefix + passText,
            finishReason: lastFinishReason,
            stoppedByBudget: false,
          };
        }
        const candidateReason = chunk.candidates?.[0]?.finishReason;
        if (candidateReason) {
          lastFinishReason = candidateReason;
        }
        const text = chunk.text;
        if (text) {
          passText += text;
          emitChunk(text);
        }
        if (Date.now() >= deadlineAt) {
          return {
            text: recoveredPrefix + passText,
            finishReason: FinishReason.MAX_TOKENS,
            stoppedByBudget: true,
          };
        }
      }

      return {
        text: recoveredPrefix + passText,
        finishReason: lastFinishReason,
        stoppedByBudget: false,
      };
    } catch (err) {
      lastError = err;
      if (passText.length > 0) {
        recoveredPrefix += passText;
      }
      if (!isTransientError(err)) {
        throw err;
      }
      console.warn(
        `[SiAjar AI] Transient error on ${attempt.model} (recovered=${recoveredPrefix.length} chars), retrying/falling back:`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  throw lastError || new Error('Layanan AI sedang sibuk.');
}

async function streamWithAutoContinue(
  ai: GoogleGenAI,
  initialPrompt: string,
  emitChunk: (text: string) => void,
  isConnectionClosed: () => boolean,
  maxContinuations = 3,
  speed: GenerationSpeed = 'cepat',
  deadlineAt: number = Number.POSITIVE_INFINITY
): Promise<{ text: string; stoppedByBudget: boolean }> {
  let fullText = '';
  let currentPrompt = initialPrompt;
  let stoppedByBudget = false;

  for (let pass = 0; pass <= maxContinuations; pass++) {
    if (isConnectionClosed()) break;
    if (Date.now() >= deadlineAt) {
      stoppedByBudget = true;
      break;
    }

    const result = await streamSinglePass(
      ai,
      currentPrompt,
      emitChunk,
      isConnectionClosed,
      speed,
      deadlineAt
    );
    fullText += result.text;

    if (result.stoppedByBudget) {
      stoppedByBudget = true;
      break;
    }

    if (result.finishReason !== FinishReason.MAX_TOKENS || isConnectionClosed()) {
      break;
    }

    const tailSnippet = fullText.slice(-1600);
    currentPrompt = `Penulisan dokumen Kurikulum Nasional di bawah ini terpotong karena batas panjang keluaran. LANJUTKAN penulisan secara PERSIS mulai tepat setelah karakter terakhir potongan berikut ini hingga tuntas (tanpa mengulang kalimat/tabel sebelumnya, tanpa salam pembuka, tetap menjaga struktur Markdown & tabel GFM yang rapi):

${tailSnippet}`;
  }

  return { text: fullText, stoppedByBudget };
}

function hasSignatureBlock(markdown: string): boolean {
  const tail = markdown.slice(-1400).toLowerCase();
  return /\|\s*[^|\n]*kepala sekolah[^|\n]*\|/.test(tail);
}

function setupSseStream(req: express.Request, res: express.Response): { isClosed: () => boolean; stopKeepAlive: () => void } {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let connectionClosed = false;
  req.on('aborted', () => {
    connectionClosed = true;
  });
  res.on('close', () => {
    if (!res.writableEnded) {
      connectionClosed = true;
    }
  });

  const keepAliveTimer = setInterval(() => {
    if (!connectionClosed && !res.writableEnded && !res.destroyed) {
      try {
        res.write(': keepalive\n\n');
      } catch {
        connectionClosed = true;
      }
    }
  }, 10000);

  return {
    isClosed: () => connectionClosed || res.writableEnded || res.destroyed,
    stopKeepAlive: () => clearInterval(keepAliveTimer),
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/generate', async (req, res) => {
  const payload = req.body as GeneratePayload;
  const menuId = payload?.menuId || 'perangkat_ajar';

  if (!payload?.mataPelajaran?.trim()) {
    res.status(400).json({ error: 'Mata pelajaran wajib diisi.' });
    return;
  }

  const requiresTopicOrList =
    menuId === 'perangkat_ajar' ||
    menuId === 'capaian_pembelajaran' ||
    menuId === 'alur_tujuan_pembelajaran' ||
    menuId === 'modul_ajar' ||
    menuId === 'materi_pembelajaran';

  if (requiresTopicOrList && !payload?.cpAtauTopik?.trim() && !payload?.daftarMateriAtauTp?.trim()) {
    res.status(400).json({ error: 'Capaian Pembelajaran (CP) atau topik materi wajib diisi.' });
    return;
  }

  if (
    menuId === 'perangkat_ajar' &&
    (!Array.isArray(payload.jenisPerangkat) || payload.jenisPerangkat.length === 0)
  ) {
    res.status(400).json({ error: 'Pilih minimal satu jenis perangkat ajar yang ingin dihasilkan.' });
    return;
  }

  const { isClosed, stopKeepAlive } = setupSseStream(req, res);
  const deadlineAt = createRequestDeadline();

  const speed: GenerationSpeed = payload?.generationSpeed === 'mendalam' ? 'mendalam' : 'cepat';
  const emitToRes = (text: string) => sendSseEvent(res, 'chunk', { text });

  try {
    const ai = getAiClient();

    if (menuId === 'perangkat_ajar') {
      // Stream header immediately, then execute all selected components in parallel while flushing in exact order!
      const header = buildPerangkatAjarHeader(payload);
      emitToRes(header);

      const components = payload.jenisPerangkat || [];
      let anyStoppedByBudget = false;
      const tasks = components.map((compId, index) => {
        let buffered = '';
        let liveSink: ((t: string) => void) | null = null;
        let caughtError: unknown = null;
        const prompt = buildComponentPrompt(compId, index + 1, payload);

        const promise = streamWithAutoContinue(
          ai,
          prompt,
          (chunk) => {
            if (liveSink) {
              liveSink(chunk);
            } else {
              buffered += chunk;
            }
          },
          isClosed,
          2,
          speed,
          deadlineAt
        )
          .then((resOut) => {
            if (resOut.stoppedByBudget) anyStoppedByBudget = true;
            return resOut.text;
          })
          .catch((err) => {
            caughtError = err;
            return '';
          });

        return {
          attachAndFlush: async () => {
            if (buffered) {
              emitToRes(buffered);
              buffered = '';
            }
            liveSink = emitToRes;
            await promise;
            liveSink = null;
            if (caughtError) {
              throw caughtError;
            }
          },
        };
      });

      for (let i = 0; i < tasks.length; i++) {
        if (isClosed() || anyStoppedByBudget) break;
        if (i > 0) {
          emitToRes('\n\n---\n\n');
        }
        await tasks[i].attachAndFlush();
      }

      if (!isClosed()) {
        if (anyStoppedByBudget) {
          sendSseEvent(res, 'partial', { reason: 'time_budget' });
        } else {
          emitToRes(buildSignatureBlock(payload));
          sendSseEvent(res, 'done', { ok: true });
        }
        res.end();
      }
    } else {
      const prompt = buildPromptByMenu(payload);
      const { text: generated, stoppedByBudget } = await streamWithAutoContinue(
        ai,
        prompt,
        emitToRes,
        isClosed,
        3,
        speed,
        deadlineAt
      );

      if (!isClosed()) {
        if (stoppedByBudget) {
          sendSseEvent(res, 'partial', { reason: 'time_budget' });
        } else {
          if (generated.trim() && !hasSignatureBlock(generated)) {
            emitToRes(buildSignatureBlock(payload));
          }
          sendSseEvent(res, 'done', { ok: true });
        }
        res.end();
      }
    }
  } catch (err) {
    if (!isClosed()) {
      const formatted = formatApiError(err);
      sendSseEvent(res, 'error', { message: formatted.message });
      res.end();
    }
  } finally {
    stopKeepAlive();
  }
});

app.post('/api/continue', async (req, res) => {
  const { currentContent, formData } = req.body as {
    currentContent: string;
    formData?: GeneratePayload;
  };

  if (!currentContent?.trim()) {
    res.status(400).json({ error: 'Konten dokumen yang terpotong wajib tersedia.' });
    return;
  }

  const { isClosed, stopKeepAlive } = setupSseStream(req, res);
  const deadlineAt = createRequestDeadline();
  const speed: GenerationSpeed = formData?.generationSpeed === 'mendalam' ? 'mendalam' : 'cepat';
  const emitToRes = (text: string) => sendSseEvent(res, 'chunk', { text });

  try {
    const ai = getAiClient();
    const tailSnippet = currentContent.slice(-2400);
    const signatureGuide = formData ? getSignatureInstruction(formData) : '';

    const prompt = `Dokumen Kurikulum Nasional berikut ini terpotong di tengah jalan sebelum selesai.
LANJUTKAN penulisan secara PERSIS mulai tepat setelah karakter terakhir potongan berikut hingga seluruh dokumen dan Lembar Pengesahan selesai tuntas.
JANGAN mengulang bagian yang sudah ditulis, JANGAN menulis salam pembuka, dan lanjutkan tepat dari posisi terpotong:
${signatureGuide ? `\nPastikan di bagian paling akhir menyertakan: ${signatureGuide}\n` : ''}

### POTONGAN AKHIR DOKUMEN SAAT INI:
${tailSnippet}`;

    const { text: continuation, stoppedByBudget } = await streamWithAutoContinue(
      ai,
      prompt,
      emitToRes,
      isClosed,
      2,
      speed,
      deadlineAt
    );

    if (!isClosed()) {
      if (stoppedByBudget) {
        sendSseEvent(res, 'partial', { reason: 'time_budget' });
      } else {
        const combinedTail = (currentContent + continuation).slice(-1200);
        if (formData && !hasSignatureBlock(combinedTail)) {
          emitToRes(buildSignatureBlock(formData));
        }
        sendSseEvent(res, 'done', { ok: true });
      }
      res.end();
    }
  } catch (err) {
    if (!isClosed()) {
      const formatted = formatApiError(err);
      sendSseEvent(res, 'error', { message: formatted.message });
      res.end();
    }
  } finally {
    stopKeepAlive();
  }
});

app.post('/api/refine', async (req, res) => {
  const { currentContent, instruction, formData } = req.body as {
    currentContent: string;
    instruction: string;
    formData?: GeneratePayload;
  };

  if (!currentContent?.trim() || !instruction?.trim()) {
    res.status(400).json({ error: 'Dokumen saat ini dan instruksi penyempurnaan wajib tersedia.' });
    return;
  }

  const { isClosed, stopKeepAlive } = setupSseStream(req, res);
  const deadlineAt = createRequestDeadline();
  const speed: GenerationSpeed = formData?.generationSpeed === 'mendalam' ? 'mendalam' : 'cepat';
  const emitToRes = (text: string) => sendSseEvent(res, 'chunk', { text });

  try {
    const ai = getAiClient();
    const contextSummary = formData
      ? `Konteks Dokumen (${formData.menuId || 'perangkat_ajar'}): ${formData.jenjang} (${formData.fase}), Mapel ${formData.mataPelajaran}, ${formData.kelas}, Semester ${formData.semester}, Tahun Ajaran ${formData.tahunAjaran || '2026/2027'}, Alokasi ${formData.alokasiJp} JP (${formData.menitPerJp} menit/JP). Kepala Sekolah: ${formData.namaKepalaSekolah || '[Nama Kepala Sekolah]'} (NIP. ${formData.nipKepalaSekolah || '-'}). Guru: ${formData.namaGuru || '[Nama Guru Penyusun]'} (NIP. ${formData.nipGuru || '-'}).`
      : '';

    const prompt = `Anda diminta menyempurnakan / meregenerasi bagian tertentu dari dokumen Kurikulum Nasional berikut ini.

${contextSummary}

### INSTRUKSI PENYEMPURNAAN DARI GURU:
${instruction}

### ATURAN PENULISAN ULANG:
- Pertahankan struktur keseluruhan dokumen yang sudah baik dan lengkap termasuk **Lembar Pengesahan (Kepala Sekolah & Guru)**.
- Terapkan instruksi penyempurnaan di atas secara mendalam, konkret, dan langsung terintegrasi ke dalam dokumen lengkap (bukan hanya potongan terpisah).
- Tetap patuhi Permendikdasmen No. 13 Tahun 2025 (3 Prinsip: Berkesadaran, Bermakna, Menggembirakan; 3 Pengalaman Belajar: Memahami, Mengaplikasi, Merefleksi; Strategi Diferensiasi; Tabel Markdown GFM rapi).
- Langsung keluarkan dokumen lengkap dalam Markdown tanpa kalimat pengantar percakapan.

### DOKUMEN SAAT INI:
${currentContent}`;

    const { text: refined, stoppedByBudget } = await streamWithAutoContinue(
      ai,
      prompt,
      emitToRes,
      isClosed,
      3,
      speed,
      deadlineAt
    );

    if (!isClosed()) {
      if (stoppedByBudget) {
        sendSseEvent(res, 'partial', { reason: 'time_budget' });
      } else {
        if (formData && refined.trim() && !hasSignatureBlock(refined)) {
          emitToRes(buildSignatureBlock(formData));
        }
        sendSseEvent(res, 'done', { ok: true });
      }
      res.end();
    }
  } catch (err) {
    if (!isClosed()) {
      const formatted = formatApiError(err);
      sendSseEvent(res, 'error', { message: formatted.message });
      res.end();
    }
  } finally {
    stopKeepAlive();
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SiAjar AI server running on http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default app;

