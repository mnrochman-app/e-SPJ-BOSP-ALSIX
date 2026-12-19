import * as XLSX from 'xlsx';
import type { Transaction } from '../types/spj';
import {
  STATUS_LABELS,
  calculateCompleteness,
  getTransactionFinancials,
} from './spjLogic';

export function buildExportRows(transactions: Transaction[]) {
  return transactions.map((tx, idx) => {
    const fin = getTransactionFinancials(tx);
    const comp = calculateCompleteness(tx);
    return {
      No: idx + 1,
      'Tahun Anggaran': tx.fiscalYear,
      Tahap: `Tahap ${tx.tahap}`,
      'Sumber Dana': tx.fundingSource,
      'No. Bukti': tx.receiptNumber,
      Tanggal: tx.date,
      'Kode Rekening': tx.accountCode,
      'Kategori Belanja': tx.category,
      'Mode Transaksi':
        tx.mode === 'barang_jasa'
          ? 'Barang/Jasa'
          : tx.mode === 'honorarium'
            ? 'Honorarium'
            : 'SPPD / Perjalanan Dinas',
      'Nama Kegiatan': tx.activityName,
      'Standar SNP': tx.snpStandard,
      'Penyedia / Penerima': tx.vendorName,
      'Nilai Bruto (Rp)': fin.bruto,
      'PPN (Rp)': fin.ppn,
      'PPh 21 (Rp)': fin.pph21,
      'PPh 22 (Rp)': fin.pph22,
      'PPh 23 (Rp)': fin.pph23,
      'Total Pajak (Rp)': fin.totalTax,
      'Nilai Netto (Rp)': fin.netto,
      'Status Bayar': tx.paidStatus,
      'Tanggal Lunas': tx.paidDate || '-',
      'Status Verifikasi': STATUS_LABELS[tx.status],
      'Kelengkapan (%)': comp.percent,
      'No. Map / Ordner': tx.archive.folderNumber || '-',
      'Catatan Revisi': tx.revisionNote || '-',
    };
  });
}

export function exportTransactionsToExcel(
  transactions: Transaction[],
  fileName: string
) {
  const rows = buildExportRows(transactions);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap SPJ');

  const categoryTotals = new Map<string, { bruto: number; pajak: number; netto: number; jumlah: number }>();
  transactions.forEach((tx) => {
    const fin = getTransactionFinancials(tx);
    const cur = categoryTotals.get(tx.category) || { bruto: 0, pajak: 0, netto: 0, jumlah: 0 };
    cur.bruto += fin.bruto;
    cur.pajak += fin.totalTax;
    cur.netto += fin.netto;
    cur.jumlah += 1;
    categoryTotals.set(tx.category, cur);
  });

  const summaryRows = Array.from(categoryTotals.entries()).map(([kategori, val]) => ({
    'Kategori Belanja': kategori,
    'Jumlah Transaksi': val.jumlah,
    'Total Bruto (Rp)': val.bruto,
    'Total Pajak (Rp)': val.pajak,
    'Total Netto (Rp)': val.netto,
  }));
  const wsSum = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSum, 'Ringkasan Kategori');

  XLSX.writeFile(wb, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

export function exportTransactionsToCsv(
  transactions: Transaction[],
  fileName: string
) {
  const rows = buildExportRows(transactions);
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function readSpreadsheetFile(file: File): Promise<string[][]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const ws = wb.Sheets[firstSheet];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    defval: '',
    raw: false,
  });
  return rows
    .filter((r) => Array.isArray(r) && r.some((cell) => String(cell ?? '').trim() !== ''))
    .map((r) => r.map((cell) => String(cell ?? '').trim()));
}

export function downloadJsonFile(payload: unknown, fileName: string) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.json') ? fileName : `${fileName}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export const SAMPLE_SIM_BOSP_ALSIX_PAYLOAD = {
  profil_sekolah: {
    nama_sekolah: 'SMP Islam Al Azhar 6 Bekasi',
    npsn: '20222930',
    tahun_anggaran: 2027,
    jumlah_siswa: 520,
    satuan_biaya_bosp: 1180000,
    pagu_total_bosp: 613600000,
    penandatangan: {
      kepala_sekolah: {
        nama: 'Moch. Nur Rochman, S.Pd',
        niy: '107000905',
        jabatan: 'Kepala Sekolah',
      },
      bendahara_bosp: {
        nama: 'Ratna Sari, S.E, M.MSi',
        jabatan: 'Bendahara BOSP',
      },
      ketua_komite: {
        nama: 'Ruli Septilinah, S.E',
        jabatan: 'Ketua Komite Sekolah',
      },
      perwakilan_yayasan: {
        nama: 'Prof. Dr. Ahmad Zain Sarnoto, M.Pd',
        jabatan: 'Ketua Bidang Pendidikan dan Kemasjidan YWAM Jakapermai',
      },
    },
  },
  data_rapat_rkas: {
    nomor_berita_acara: '012/BA-RKAS/SMPIA6/XII/2026',
    tanggal_rapat: '2026-12-10',
    tempat: 'Aula SMP Islam Al Azhar 6 Bekasi',
    jumlah_peserta: 28,
    status_pengesahan: 'Disahkan bersama Komite Sekolah dan Perwakilan Yayasan',
    catatan: 'Prioritas peningkatan literasi, numerasi, asesmen digital, dan perawatan sarpras.',
  },
  rapor_pendidikan: {
    tahun_rapor: 2026,
    indikator_prioritas: [
      {
        kode: 'A.1',
        nama: 'Kemampuan Literasi',
        skor: 78.4,
        kategori: 'Baik',
        akar_masalah: 'Ketersediaan bahan bacaan pengayaan sains & literasi Islam masih terbatas.',
      },
      {
        kode: 'A.2',
        nama: 'Kemampuan Numerasi',
        skor: 72.1,
        kategori: 'Sedang',
        akar_masalah: 'Pelatihan guru dalam penyusunan soal berbasis AKM perlu diperkuat.',
      },
      {
        kode: 'D.1',
        nama: 'Kualitas Pembelajaran',
        skor: 76.0,
        kategori: 'Baik',
        akar_masalah: 'Optimalisasi perangkat pembelajaran interaktif di laboratorium komputer.',
      },
    ],
  },
  pemetaan_rkas_bosp_2027: [
    {
      id_program: 'ALX-2027-001',
      kode_kegiatan: '03.03.07',
      kode_rekening: '5.1.02.01.01.0026',
      standar_snp: '8. Pengembangan & Implementasi Penilaian',
      komponen_bosp: 'Pelaksanaan Kegiatan Asesmen dan Evaluasi Pembelajaran',
      nama_kegiatan: 'Penggandaan Soal Asesmen Sumatif Tengah Semester',
      uraian_belanja: 'Fotokopi dan Penjilidan Naskah Soal ASTS Ganjil',
      volume: 520,
      satuan: 'Eksemplar',
      harga_satuan: 'Rp 4.500,00',
      total_anggaran: 'Rp 2.340.000,00',
      tahap_pencairan: 'Tahap 1',
      sumber_dana: 'BOSP Reguler',
      jenis_belanja: 'Belanja Barang & Jasa',
      bulan_rencana: '2027-03',
      mode_spj_default: 'barang_jasa',
      ringkasan_keputusan: 'Disetujui penuh untuk pelaksanaan ASTS berbasis cetak cadangan.',
    },
    {
      id_program: 'ALX-2027-002',
      kode_kegiatan: '04.06.05',
      kode_rekening: '5.1.02.02.01.0013',
      standar_snp: '4. Pengembangan Pendidik & Tendik',
      komponen_bosp: 'Pengembangan Profesi Pendidik dan Tenaga Kependidikan',
      nama_kegiatan: 'Workshop Penyusunan Soal Numerasi Berbasis AKM',
      uraian_belanja: 'Honorarium Narasumber Workshop AKM Guru',
      volume: 2,
      satuan: 'Sesi',
      harga_satuan: 'Rp 1.500.000,00',
      total_anggaran: 'Rp 3.000.000,00',
      tahap_pencairan: 'Tahap 1',
      sumber_dana: 'BOSP Reguler',
      jenis_belanja: 'Belanja Pegawai',
      bulan_rencana: '2027-02',
      mode_spj_default: 'honorarium',
      ringkasan_keputusan: 'Rekomendasi langsung dari indikator A.2 Rapor Pendidikan.',
    },
    {
      id_program: 'ALX-2027-003',
      kode_kegiatan: '06.05.08',
      kode_rekening: '5.1.02.04.01.0003',
      standar_snp: '6. Pengembangan Standar Pengelolaan',
      komponen_bosp: 'Administrasi Kegiatan Sekolah',
      nama_kegiatan: 'Rapat Koordinasi Kepala Sekolah & Operator BOSP',
      uraian_belanja: 'Biaya Perjalanan Dinas Dalam Kota Rakor RKAS Dinas Pendidikan',
      volume: 2,
      satuan: 'Orang',
      harga_satuan: 'Rp 350.000,00',
      total_anggaran: 'Rp 700.000,00',
      tahap_pencairan: 'Tahap 1',
      sumber_dana: 'BOSP Reguler',
      jenis_belanja: 'Belanja Barang & Jasa',
      bulan_rencana: '2027-04',
      mode_spj_default: 'sppd',
      ringkasan_keputusan: 'Koordinasi sinkronisasi pelaporan ARKAS Kota Bekasi.',
    },
    {
      id_program: 'ALX-2027-004',
      kode_kegiatan: '05.02.03',
      kode_rekening: '5.2.05.01.01.0001',
      standar_snp: '5. Pengembangan Sarana & Prasarana',
      komponen_bosp: 'Pengembangan Perpustakaan',
      nama_kegiatan: 'Pengadaan Buku Referensi Literasi & Sains',
      uraian_belanja: 'Buku Pengayaan Literasi Islam dan Sains Terapan',
      volume: 60,
      satuan: 'Eksemplar',
      harga_satuan: 'Rp 95.000,00',
      total_anggaran: 'Rp 5.700.000,00',
      tahap_pencairan: 'Tahap 2',
      sumber_dana: 'BOSP Reguler',
      jenis_belanja: 'Belanja Modal',
      bulan_rencana: '2027-08',
      mode_spj_default: 'barang_jasa',
      ringkasan_keputusan: 'Memperkuat capaian literasi A.1 di perpustakaan sekolah.',
    },
  ],
};

export function downloadSimBospSampleJson() {
  downloadJsonFile(SAMPLE_SIM_BOSP_ALSIX_PAYLOAD, 'Contoh_SIM_BOSP_ALSIX_2027.json');
}

export const ARKAS_TEMPLATE_ROWS = [
  {
    'No. Bukti': '009/BKU/2027',
    Tanggal: '2027-03-20',
    'Kode Rekening': '5.1.02.01.01.0024',
    'Kode Kegiatan': '06.05.01',
    'Uraian Kegiatan': 'Pembelian Spidol Whiteboard & Penghapus Kelas',
    Volume: 10,
    Satuan: 'Pak',
    'Harga Satuan': 85000,
    Total: 850000,
    'Jenis Belanja': 'Belanja Barang & Jasa',
    Tahap: 'Tahap 1',
    'Sumber Dana': 'BOSP Reguler',
  },
  {
    'No. Bukti': '010/BKU/2027',
    Tanggal: '2027-03-25',
    'Kode Rekening': '5.1.02.02.01.0013',
    'Kode Kegiatan': '04.06.02',
    'Uraian Kegiatan': 'Honorarium Pelatih Ekstrakurikuler Pramuka',
    Volume: 4,
    Satuan: 'Pertemuan',
    'Harga Satuan': 350000,
    Total: 1400000,
    'Jenis Belanja': 'Belanja Pegawai',
    Tahap: 'Tahap 1',
    'Sumber Dana': 'BOSP Reguler',
  },
  {
    'No. Bukti': '011/BKU/2027',
    Tanggal: '2027-08-14',
    'Kode Rekening': '5.2.05.01.01.0001',
    'Kode Kegiatan': '05.02.03',
    'Uraian Kegiatan': 'Pengadaan Buku Pengayaan Literasi Perpustakaan',
    Volume: 25,
    Satuan: 'Eksemplar',
    'Harga Satuan': 92000,
    Total: 2300000,
    'Jenis Belanja': 'Belanja Modal',
    Tahap: 'Tahap 2',
    'Sumber Dana': 'BOSP Reguler',
  },
];

export function downloadArkasTemplateExcel() {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(ARKAS_TEMPLATE_ROWS);
  ws['!cols'] = [
    { wch: 15 },
    { wch: 12 },
    { wch: 22 },
    { wch: 14 },
    { wch: 42 },
    { wch: 8 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 22 },
    { wch: 10 },
    { wch: 15 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Template ARKAS');
  XLSX.writeFile(wb, 'Template_Impor_ARKAS_BOSP_ALSIX.xlsx');
}
