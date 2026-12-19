import type {
  AppDatabase,
  DocTemplateId,
  FundingSource,
  HonorItem,
  RkasPlanItem,
  SpendingCategory,
  Transaction,
  TransactionMode,
  TaxConfig,
} from '../types/spj';

const SATUAN = [
  '',
  'Satu',
  'Dua',
  'Tiga',
  'Empat',
  'Lima',
  'Enam',
  'Tujuh',
  'Delapan',
  'Sembilan',
  'Sepuluh',
  'Sebelas',
];

function terbilangCore(n: number): string {
  const num = Math.floor(Math.abs(n));
  if (num < 12) {
    return SATUAN[num];
  }
  if (num < 20) {
    return `${terbilangCore(num - 10)} Belas`;
  }
  if (num < 100) {
    const puluhan = Math.floor(num / 10);
    const sisa = num % 10;
    return `${SATUAN[puluhan]} Puluh${sisa > 0 ? ` ${terbilangCore(sisa)}` : ''}`;
  }
  if (num < 200) {
    const sisa = num - 100;
    return `Seratus${sisa > 0 ? ` ${terbilangCore(sisa)}` : ''}`;
  }
  if (num < 1000) {
    const ratusan = Math.floor(num / 100);
    const sisa = num % 100;
    return `${SATUAN[ratusan]} Ratus${sisa > 0 ? ` ${terbilangCore(sisa)}` : ''}`;
  }
  if (num < 2000) {
    const sisa = num - 1000;
    return `Seribu${sisa > 0 ? ` ${terbilangCore(sisa)}` : ''}`;
  }
  if (num < 1_000_000) {
    const ribuan = Math.floor(num / 1000);
    const sisa = num % 1000;
    return `${terbilangCore(ribuan)} Ribu${sisa > 0 ? ` ${terbilangCore(sisa)}` : ''}`;
  }
  if (num < 1_000_000_000) {
    const jutaan = Math.floor(num / 1_000_000);
    const sisa = num % 1_000_000;
    return `${terbilangCore(jutaan)} Juta${sisa > 0 ? ` ${terbilangCore(sisa)}` : ''}`;
  }
  if (num < 1_000_000_000_000) {
    const miliaran = Math.floor(num / 1_000_000_000);
    const sisa = num % 1_000_000_000;
    return `${terbilangCore(miliaran)} Miliar${sisa > 0 ? ` ${terbilangCore(sisa)}` : ''}`;
  }
  const triliunan = Math.floor(num / 1_000_000_000_000);
  const sisa = num % 1_000_000_000_000;
  return `${terbilangCore(triliunan)} Triliun${sisa > 0 ? ` ${terbilangCore(sisa)}` : ''}`;
}

export function terbilang(amount: number): string {
  if (!Number.isFinite(amount)) return 'Nol Rupiah';
  const rounded = Math.round(amount);
  if (rounded === 0) return 'Nol Rupiah';
  const prefix = rounded < 0 ? 'Minus ' : '';
  return `${prefix}${terbilangCore(Math.abs(rounded)).replace(/\s+/g, ' ').trim()} Rupiah`;
}

export function formatNumber(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const digits = Math.abs(safe).toString();
  const formatted = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${formatted}`;
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  if (safe < 0) return `-Rp ${formatNumber(Math.abs(safe))}`;
  return `Rp ${formatNumber(safe)}`;
}

export const BULAN_INDO = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const ROMAN_MONTHS = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
];

export function getRomanMonth(month1To12: number): string {
  const idx = Math.max(0, Math.min(11, Math.floor(month1To12) - 1));
  return ROMAN_MONTHS[idx];
}

export function getMonthIndexFromDate(dateStr: string): number {
  if (!dateStr) return 0;
  const parts = dateStr.split('-');
  if (parts.length >= 2) {
    const m = parseInt(parts[1], 10);
    if (m >= 1 && m <= 12) return m - 1;
  }
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? 0 : d.getMonth();
}

export function formatTanggalIndo(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    const d = parseInt(parts[2], 10);
    if (!Number.isNaN(y) && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${d} ${BULAN_INDO[m - 1]} ${y}`;
    }
  }
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return `${dt.getDate()} ${BULAN_INDO[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function generateDocNumber(
  pattern: string,
  seq: number,
  dateStr: string,
  tahap: 1 | 2 = 1
): string {
  const parts = dateStr.split('-');
  const year = parts[0] && /^\d{4}$/.test(parts[0]) ? parts[0] : '2027';
  const monthNum = parts[1] ? Math.max(1, Math.min(12, parseInt(parts[1], 10) || 1)) : 1;
  const paddedSeq = String(Math.max(1, Math.floor(seq))).padStart(3, '0');
  const paddedMonth = String(monthNum).padStart(2, '0');

  return pattern
    .replaceAll('{NO}', paddedSeq)
    .replaceAll('{BLN_ROMAWI}', getRomanMonth(monthNum))
    .replaceAll('{BLN}', paddedMonth)
    .replaceAll('{TAHUN}', year)
    .replaceAll('{THP}', String(tahap));
}

export function calculateTransactionBruto(
  tx: Pick<Transaction, 'mode' | 'items' | 'honorItems' | 'sppdItems'>
): number {
  if (tx.mode === 'barang_jasa') {
    return tx.items.reduce(
      (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.unitPrice) || 0),
      0
    );
  }
  if (tx.mode === 'honorarium') {
    return tx.honorItems.reduce(
      (sum, item) => sum + (Number(item.volume) || 0) * (Number(item.rate) || 0),
      0
    );
  }
  return tx.sppdItems.reduce(
    (sum, item) =>
      sum +
      (Number(item.transportCost) || 0) +
      (Number(item.dailyAllowance) || 0) +
      (Number(item.lodgingCost) || 0),
    0
  );
}

export interface TaxBreakdown {
  bruto: number;
  ppn: number;
  pph21: number;
  pph22: number;
  pph23: number;
  totalTax: number;
  netto: number;
}

export function calculateTaxBreakdown(
  bruto: number,
  taxes: TaxConfig,
  honorItems?: HonorItem[],
  mode?: TransactionMode
): TaxBreakdown {
  const safeBruto = Math.round(Math.max(0, bruto));
  const ppn = taxes.ppnEnabled ? Math.round((safeBruto * Math.max(0, taxes.ppnPercent)) / 100) : 0;

  let pph21 = 0;
  if (taxes.pph21Enabled) {
    if (mode === 'honorarium' && honorItems && honorItems.length > 0) {
      pph21 = honorItems.reduce((sum, item) => {
        const sub = (Number(item.volume) || 0) * (Number(item.rate) || 0);
        const pct = item.pphPercent !== undefined ? Math.max(0, item.pphPercent) : Math.max(0, taxes.pph21Percent);
        return sum + Math.round((sub * pct) / 100);
      }, 0);
    } else {
      pph21 = Math.round((safeBruto * Math.max(0, taxes.pph21Percent)) / 100);
    }
  }

  const pph22 = taxes.pph22Enabled ? Math.round((safeBruto * Math.max(0, taxes.pph22Percent)) / 100) : 0;
  const pph23 = taxes.pph23Enabled ? Math.round((safeBruto * Math.max(0, taxes.pph23Percent)) / 100) : 0;

  const totalTax = ppn + pph21 + pph22 + pph23;
  const netto = Math.max(0, safeBruto - totalTax);

  return { bruto: safeBruto, ppn, pph21, pph22, pph23, totalTax, netto };
}

export function getTransactionFinancials(tx: Transaction): TaxBreakdown {
  const bruto = calculateTransactionBruto(tx);
  return calculateTaxBreakdown(bruto, tx.taxes, tx.honorItems, tx.mode);
}

export interface CompletenessResult {
  percent: number;
  done: number;
  total: number;
  missing: string[];
}

export function calculateCompleteness(tx: Transaction): CompletenessResult {
  const checks: Array<{ label: string; ok: boolean }> = [
    { label: 'Nota / Struk Pembayaran', ok: tx.checklist.notaStruk },
    { label: 'Bukti Transfer / Kas', ok: tx.checklist.buktiTransfer },
    { label: 'Dokumentasi Foto Kegiatan', ok: tx.checklist.dokumentasiFoto || tx.photos.length > 0 },
  ];

  if (tx.mode === 'barang_jasa') {
    checks.push(
      { label: 'Surat / Nota Pesanan', ok: tx.checklist.suratPesanan },
      { label: 'Faktur / Invoice Penyedia', ok: tx.checklist.fakturInvoice },
      { label: 'BAST Serah Terima', ok: tx.checklist.bast }
    );
  } else if (tx.mode === 'honorarium') {
    checks.push({ label: 'Daftar Tanda Terima Honor', ok: tx.checklist.daftarHonor });
  } else if (tx.mode === 'sppd') {
    checks.push({ label: 'Surat Tugas & SPPD', ok: tx.checklist.sppdSuratTugas });
  }

  const fin = getTransactionFinancials(tx);
  if (fin.totalTax > 0) {
    checks.push({ label: 'Bukti Setor Pajak', ok: tx.checklist.buktiPajak });
  }

  checks.push({ label: 'Persetujuan Kepala Sekolah', ok: tx.status === 'disetujui' });

  const done = checks.filter((c) => c.ok).length;
  const total = checks.length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  const missing = checks.filter((c) => !c.ok).map((c) => c.label);

  return { percent, done, total, missing };
}

export interface ReadinessIndexResult {
  index: number;
  berkas: number;
  pajak: number;
  foto: number;
  approval: number;
}

export function calculateReadinessIndex(transactions: Transaction[]): ReadinessIndexResult {
  if (transactions.length === 0) {
    return { index: 0, berkas: 0, pajak: 0, foto: 0, approval: 0 };
  }

  const berkasAvg =
    transactions.reduce((sum, tx) => sum + calculateCompleteness(tx).percent, 0) /
    transactions.length;

  const taxableTxs = transactions.filter((tx) => getTransactionFinancials(tx).totalTax > 0);
  const pajakAvg =
    taxableTxs.length === 0
      ? 100
      : (taxableTxs.filter((tx) => tx.checklist.buktiPajak).length / taxableTxs.length) * 100;

  const fotoAvg =
    (transactions.filter((tx) => tx.photos.length > 0 || tx.checklist.dokumentasiFoto).length /
      transactions.length) *
    100;

  const approvalAvg =
    (transactions.filter((tx) => tx.status === 'disetujui').length / transactions.length) * 100;

  const index = Math.round(berkasAvg * 0.35 + pajakAvg * 0.2 + fotoAvg * 0.2 + approvalAvg * 0.25);

  return {
    index,
    berkas: Math.round(berkasAvg),
    pajak: Math.round(pajakAvg),
    foto: Math.round(fotoAvg),
    approval: Math.round(approvalAvg),
  };
}

export const DOC_TEMPLATE_LABELS: Record<DocTemplateId, string> = {
  sampul: 'Sampul & Checklist SPJ',
  kuitansi: 'Kuitansi Pembayaran',
  model_a2: 'Model A2 / Bukti Pengeluaran',
  nota_pesanan: 'Nota / Surat Pesanan',
  invoice: 'Invoice / Faktur Penyedia',
  bast: 'Berita Acara Serah Terima (BAST)',
  daftar_honor: 'Daftar Tanda Terima Honorarium',
  sppd: 'Surat Tugas & Tanda Terima SPPD',
  dokumentasi: 'Lembar Dokumentasi Kegiatan',
  sptjm: 'SPTJM Kepala Sekolah',
};

export function getApplicableDocs(tx: Transaction): DocTemplateId[] {
  const docs: DocTemplateId[] = ['sampul', 'kuitansi', 'model_a2'];
  if (tx.mode === 'barang_jasa') {
    docs.push('nota_pesanan', 'invoice', 'bast');
  } else if (tx.mode === 'honorarium') {
    docs.push('daftar_honor');
  } else if (tx.mode === 'sppd') {
    docs.push('sppd');
  }
  docs.push('dokumentasi');
  return docs;
}

export const STATUS_LABELS: Record<Transaction['status'], string> = {
  draft: 'Draft',
  menunggu: 'Menunggu Verifikasi',
  revisi: 'Perlu Revisi',
  disetujui: 'Disetujui & Terkunci',
};

export const SNP_STANDARDS = [
  '1. Pengembangan Kompetensi Lulusan',
  '2. Pengembangan Standar Isi',
  '3. Pengembangan Standar Proses',
  '4. Pengembangan Pendidik & Tendik',
  '5. Pengembangan Sarana & Prasarana',
  '6. Pengembangan Standar Pengelolaan',
  '7. Pengembangan Standar Pembiayaan',
  '8. Pengembangan & Implementasi Penilaian',
];

export function generateValidationCode(tx: Transaction): string {
  const seed = `${tx.receiptNumber}|${tx.date}|${getTransactionFinancials(tx).bruto}|${tx.id}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `ALSX-${tx.fiscalYear}-${code}`;
}

export function buildQrPayload(tx: Transaction, schoolName: string): string {
  const fin = getTransactionFinancials(tx);
  return JSON.stringify({
    sekolah: schoolName,
    noBukti: tx.receiptNumber,
    tanggal: tx.date,
    bruto: fin.bruto,
    netto: fin.netto,
    status: 'Disetujui',
    kode: tx.validationCode || generateValidationCode(tx),
  });
}

export function parseDelimitedTable(rawText: string): string[][] {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const first = lines[0];
  let delimiter = '\t';
  if (!first.includes('\t')) {
    if (first.includes(';')) delimiter = ';';
    else delimiter = ',';
  }

  return lines.map((line) => {
    if (delimiter === '\t') {
      return line.split('\t').map((cell) => cell.trim());
    }
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  });
}

export function parseNumericString(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val !== 'string') return 0;
  let cleaned = val.replace(/Rp\.?/gi, '').replace(/\s+/g, '').replace(/[^\d.,-]/g, '');
  if (!cleaned) return 0;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    // Format Indonesia: "1.500.000,00" -> titik ribuan, koma desimal
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // Format internasional: "1,500,000.00" -> koma ribuan, titik desimal
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    // "1500000,00" vs "1,500,000"
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      cleaned = `${parts[0]}.${parts[1]}`;
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasDot) {
    // "1.500.000" -> ribuan, vs "12.5" -> desimal
    const parts = cleaned.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0] !== '0')) {
      cleaned = cleaned.replace(/\./g, '');
    }
  }

  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function inferSpendingCategory(
  rawCategory: unknown,
  accountCode: string
): SpendingCategory {
  const catStr = String(rawCategory ?? '').trim();
  if (catStr) {
    if (/pegawai|honor/i.test(catStr)) return 'Belanja Pegawai';
    if (/modal|aset|peralatan|mesin|buku/i.test(catStr)) return 'Belanja Modal';
    if (/barang|jasa|operasional/i.test(catStr)) return 'Belanja Barang & Jasa';
  }
  const code = accountCode.trim();
  if (code === '5.1.02.02.01.0013') return 'Belanja Pegawai';
  if (code.startsWith('5.2.')) return 'Belanja Modal';
  return 'Belanja Barang & Jasa';
}

export function normalizeFundingSource(raw: unknown): FundingSource {
  return /kinerja/i.test(String(raw ?? '')) ? 'BOSP Kinerja' : 'BOSP Reguler';
}

export function normalizeTahap(raw: unknown): 1 | 2 {
  const str = String(raw ?? '').trim();
  if (str === '2' || /tahap\s*2|smt\s*2|semester\s*2|ganjil|jul|agu|sep|okt|nov|des/i.test(str)) {
    return 2;
  }
  return 1;
}

export function normalizeBulanRencana(raw: unknown, fallbackYear: number, tahap: 1 | 2): string {
  const str = String(raw ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  if (/^\d{4}-\d{2}$/.test(str)) return `${str}-01`;
  const monthIdx = BULAN_INDO.findIndex((b) => str.toLowerCase().includes(b.toLowerCase()));
  if (monthIdx >= 0) {
    return `${fallbackYear}-${String(monthIdx + 1).padStart(2, '0')}-01`;
  }
  return `${fallbackYear}-${tahap === 2 ? '07' : '01'}-01`;
}

export function normalizeModeSpj(
  raw: unknown,
  category: SpendingCategory,
  activityName: string
): TransactionMode {
  const str = String(raw ?? '').trim().toLowerCase();
  if (str === 'honorarium' || /honor/.test(str)) return 'honorarium';
  if (str === 'sppd' || /perjalanan|dinas|sppd/.test(str)) return 'sppd';
  if (str === 'barang_jasa' || /barang|jasa/.test(str)) return 'barang_jasa';
  if (category === 'Belanja Pegawai' || /honor|narasumber|pelatih/i.test(activityName)) {
    return 'honorarium';
  }
  if (/perjalanan dinas|sppd|mkks|rakor/i.test(activityName)) {
    return 'sppd';
  }
  return 'barang_jasa';
}

function extractSignatoryObj(val: unknown): { roleLabel?: string; name?: string; idLabel?: string; idNumber?: string } | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed ? { name: trimmed } : undefined;
  }
  if (typeof val === 'object') {
    const o = val as Record<string, unknown>;
    const name = String(o.nama || o.name || '').trim();
    const roleLabel = String(o.jabatan || o.roleLabel || o.role || '').trim();
    const idNumber = String(o.niy || o.nip || o.idNumber || o.niy_nip || '').trim();
    const idLabel = o.nip ? 'NIP.' : o.niy ? 'NIY.' : String(o.idLabel || '').trim();
    return {
      ...(name ? { name } : {}),
      ...(roleLabel ? { roleLabel } : {}),
      ...(idNumber ? { idNumber } : {}),
      ...(idLabel ? { idLabel } : {}),
    };
  }
  return undefined;
}

export interface SimBospParseResult {
  ok: boolean;
  error?: string;
  items?: RkasPlanItem[];
  fiscalYear?: number;
  profileSync?: {
    schoolName?: string;
    npsn?: string;
    fiscalYear?: number;
    paguTotalBosp?: number;
    jumlahSiswa?: number;
    satuanBiayaBosp?: number;
    signatories?: {
      kepsek?: { roleLabel?: string; name?: string; idLabel?: string; idNumber?: string };
      bendahara?: { roleLabel?: string; name?: string; idLabel?: string; idNumber?: string };
      komite?: { roleLabel?: string; name?: string; idLabel?: string; idNumber?: string };
      yayasan?: { roleLabel?: string; name?: string; idLabel?: string; idNumber?: string };
    };
  };
  profilSekolahRaw?: Record<string, unknown>;
  dataRapatRkas?: unknown;
  raporPendidikan?: unknown;
}

function mapSnpCodeToLabel(raw: unknown): string | undefined {
  const str = String(raw ?? '').trim();
  if (!str) return undefined;
  const m = str.match(/^SNP[-\s]?([1-8])$/i);
  if (m) return SNP_STANDARDS[Number(m[1]) - 1];
  return str;
}

function parseSchoolYear(val: unknown): number | undefined {
  if (val === undefined || val === null) return undefined;
  const match = String(val).match(/\b(20[2-9]\d)\b/);
  if (match) return Number(match[1]);
  const num = parseNumericString(val);
  return num >= 2020 && num <= 2099 ? Math.round(num) : undefined;
}

function splitIdLabelNumber(raw: unknown): { idLabel?: string; idNumber?: string } {
  const s = String(raw ?? '').trim();
  if (!s) return {};
  const m = s.match(/^(NIY|NIP|NUPTK|NIK)\.?\s*(.+)$/i);
  if (m) return { idLabel: `${m[1].toUpperCase()}.`, idNumber: m[2].trim() };
  return { idNumber: s };
}

function inferScheduleFromNote(
  note: string,
  fallbackYear: number,
  explicitTahap?: unknown
): { tahap: 1 | 2; date: string } {
  if (explicitTahap !== undefined && String(explicitTahap).trim() !== '') {
    const t = normalizeTahap(explicitTahap);
    return { tahap: t, date: `${fallbackYear}-${t === 2 ? '07' : '01'}-01` };
  }
  const monthAliases: Array<{ regex: RegExp; month: number }> = [
    { regex: /\bjan(uari)?\b/i, month: 1 },
    { regex: /\bfeb(ruari)?\b/i, month: 2 },
    { regex: /\bmar(et)?\b/i, month: 3 },
    { regex: /\bapr(il)?\b/i, month: 4 },
    { regex: /\bmei\b/i, month: 5 },
    { regex: /\bjun(i)?\b/i, month: 6 },
    { regex: /\bjul(i)?\b/i, month: 7 },
    { regex: /\bagu(stus)?|ags\b/i, month: 8 },
    { regex: /\bsep(tember)?\b/i, month: 9 },
    { regex: /\bokt(ober)?\b/i, month: 10 },
    { regex: /\bnov(ember)?\b/i, month: 11 },
    { regex: /\bdes(ember)?\b/i, month: 12 },
  ];
  const jadwalMatch = note.match(/jadwal\s*:\s*([^.;]+)/i);
  if (jadwalMatch) {
    const seg = jadwalMatch[1];
    for (const alias of monthAliases) {
      if (alias.regex.test(seg)) {
        const tahap: 1 | 2 = alias.month >= 7 ? 2 : 1;
        return { tahap, date: `${fallbackYear}-${String(alias.month).padStart(2, '0')}-01` };
      }
    }
  }
  if (/tahap\s*2/i.test(note)) {
    return { tahap: 2, date: `${fallbackYear}-07-01` };
  }
  return { tahap: 1, date: `${fallbackYear}-03-01` };
}

function inferAccountCodeFromEntry(
  rawCode: unknown,
  kategoriBelanja: string,
  itemText: string,
  note: string,
  unitPrice: number
): string {
  const explicit = String(rawCode ?? '').trim();
  if (explicit) return explicit;

  const fullCodeMatch = note.match(/\b5\.\d{1,2}\.\d{2}\.\d{2}\.\d{2}\.\d{4}\b/);
  if (fullCodeMatch) return fullCodeMatch[0];

  if (/5\.2\.05/i.test(note) && !/tidak dihitung sebagai.*5\.2\.05/i.test(note)) {
    return '5.2.05.01.01.0001';
  }
  if (/non-?kapitalisasi|5\.1\.02\.\*|5\.1\.02\b/i.test(note)) {
    return '5.1.02.01.01.0024';
  }
  if (/honorarium|honor\b/i.test(kategoriBelanja) || /^honorarium/i.test(itemText)) {
    return '5.1.02.02.01.0013';
  }
  if (/buku teks|nonteks|non-?teks/i.test(kategoriBelanja)) {
    return '5.2.05.01.01.0001';
  }
  if (
    unitPrice >= 1000000 &&
    /\b(komputer|all-in-one|laptop|scanner|mesin|pencacah|shredder|printer|proyektor)\b/i.test(
      itemText
    )
  ) {
    return '5.2.02.10.01.0002';
  }
  return '5.1.02.01.01.0024';
}

export function validateSimBospJson(
  raw: unknown,
  existingRefIds: string[] = []
): SimBospParseResult {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Struktur berkas JSON tidak valid (harus berupa objek atau array).' };
  }

  const existingSet = new Set(existingRefIds.filter(Boolean).map((x) => x.trim().toLowerCase()));
  const obj = raw as Record<string, unknown>;

  // Extract top-level context objects (supports both 4-key SIM-BOSP ALSIX & backup-sim-bosp-alsix formats)
  const profilRaw =
    obj.profil_sekolah && typeof obj.profil_sekolah === 'object'
      ? (obj.profil_sekolah as Record<string, unknown>)
      : obj.school && typeof obj.school === 'object'
        ? (obj.school as Record<string, unknown>)
        : undefined;

  const hasLegacyMeetingContext =
    obj.meeting !== undefined ||
    obj.notulenAgendas !== undefined ||
    obj.participants !== undefined ||
    obj.staff !== undefined ||
    obj.sisaDana2026 !== undefined ||
    obj.strategicPlan !== undefined ||
    obj.realisasiReport !== undefined;

  const dataRapatRkas =
    obj.data_rapat_rkas !== undefined
      ? obj.data_rapat_rkas
      : hasLegacyMeetingContext
        ? {
            meeting: obj.meeting,
            participants: obj.participants,
            staff: obj.staff,
            sisaDana2026: obj.sisaDana2026,
            notulenAgendas: obj.notulenAgendas,
            calendarMilestones: obj.calendarMilestones,
            strategicPlan: obj.strategicPlan,
            realisasiReport: obj.realisasiReport,
          }
        : undefined;

  const raporPendidikan =
    obj.rapor_pendidikan !== undefined ? obj.rapor_pendidikan : obj.raporPendidikan;

  // Determine fiscal year
  const defaultYear =
    parseSchoolYear(profilRaw?.tahun_anggaran) ??
    parseSchoolYear(profilRaw?.tahunAnggaran) ??
    parseSchoolYear(profilRaw?.fiscalYear) ??
    parseSchoolYear(obj.tahun_anggaran) ??
    parseSchoolYear(obj.tahunAnggaran) ??
    parseSchoolYear(obj.fiscalYear) ??
    2027;

  // Extract optional school profile & signatories sync payload
  let profileSync: SimBospParseResult['profileSync'];
  if (profilRaw) {
    const jumlahSiswa = parseNumericString(
      profilRaw.jumlah_siswa ?? profilRaw.jumlahSiswaCutoff ?? profilRaw.jumlahSiswa
    );
    const satuanBiaya = parseNumericString(
      profilRaw.satuan_biaya_bosp ?? profilRaw.tarifSatuanSiswa ?? profilRaw.satuanBiayaBosp
    );
    const directPagu = parseNumericString(
      profilRaw.pagu_total_bosp ??
        profilRaw.pagu_total ??
        profilRaw.total_pagu ??
        profilRaw.paguBospReguler ??
        profilRaw.paguTotalBosp
    );
    const paguTotalBosp =
      directPagu > 0
        ? directPagu
        : jumlahSiswa > 0 && satuanBiaya > 0
          ? jumlahSiswa * satuanBiaya
          : undefined;

    const sigRaw =
      profilRaw.penandatangan && typeof profilRaw.penandatangan === 'object'
        ? (profilRaw.penandatangan as Record<string, unknown>)
        : undefined;

    const rawNpsn = String(profilRaw.npsn || '').trim();
    const cleanNpsn = rawNpsn.match(/\b(\d{8})\b/)?.[1] || rawNpsn.split('·')[0].trim() || undefined;

    const kepsekIdSplit = splitIdLabelNumber(profilRaw.nipKepalaSekolah);
    const hasFlatSignatories = Boolean(
      profilRaw.kepalaSekolah ||
        profilRaw.bendaharaBosp ||
        profilRaw.ketuaKomite ||
        profilRaw.perwakilanYwam
    );

    profileSync = {
      schoolName:
        String(profilRaw.nama_sekolah || profilRaw.namaSekolah || profilRaw.name || '').trim() ||
        undefined,
      npsn: cleanNpsn,
      fiscalYear: defaultYear,
      paguTotalBosp,
      jumlahSiswa: jumlahSiswa > 0 ? jumlahSiswa : undefined,
      satuanBiayaBosp: satuanBiaya > 0 ? satuanBiaya : undefined,
      signatories: sigRaw
        ? {
            kepsek: extractSignatoryObj(sigRaw.kepala_sekolah || sigRaw.kepsek),
            bendahara: extractSignatoryObj(sigRaw.bendahara_bosp || sigRaw.bendahara),
            komite: extractSignatoryObj(sigRaw.ketua_komite || sigRaw.komite),
            yayasan: extractSignatoryObj(sigRaw.yayasan || sigRaw.perwakilan_yayasan),
          }
        : hasFlatSignatories
          ? {
              kepsek: profilRaw.kepalaSekolah
                ? {
                    roleLabel: 'Kepala Sekolah',
                    name: String(profilRaw.kepalaSekolah).trim(),
                    ...kepsekIdSplit,
                  }
                : undefined,
              bendahara: profilRaw.bendaharaBosp
                ? {
                    roleLabel: 'Bendahara BOSP',
                    name: String(profilRaw.bendaharaBosp).trim(),
                  }
                : undefined,
              komite: profilRaw.ketuaKomite
                ? {
                    roleLabel: 'Ketua Komite Sekolah',
                    name: String(profilRaw.ketuaKomite).trim(),
                  }
                : undefined,
              yayasan: profilRaw.perwakilanYwam
                ? {
                    roleLabel:
                      String(profilRaw.jabatanPerwakilanYwam || '').trim() ||
                      'Perwakilan Yayasan',
                    name: String(profilRaw.perwakilanYwam).trim(),
                  }
                : undefined,
            }
          : undefined,
    };
  }

  // Locate items array with SIM-BOSP ALSIX formats + legacy fallbacks
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(obj.pemetaan_rkas_bosp_2027)
      ? obj.pemetaan_rkas_bosp_2027
      : Array.isArray(obj.pemetaan_rkas)
        ? obj.pemetaan_rkas
        : Array.isArray(obj.rkasItems)
          ? obj.rkasItems
          : Array.isArray(obj.rkas_items)
            ? obj.rkas_items
            : Array.isArray(obj.items)
              ? obj.items
              : Array.isArray(obj.kegiatan)
                ? obj.kegiatan
                : Array.isArray(obj.rkas)
                  ? obj.rkas
                  : null;

  if (!list || list.length === 0) {
    return {
      ok: false,
      error:
        'Tidak ditemukan daftar kegiatan (array "pemetaan_rkas_bosp_2027", "rkasItems", "items", "kegiatan", atau "rkas").',
    };
  }

  const parsedItems: RkasPlanItem[] = [];
  const seenInBatch = new Set<string>();

  for (let i = 0; i < list.length; i += 1) {
    const entry = list[i];
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;

    const refProgramId = String(
      e.id_program || e.id || e.kode_program || `PRG-${defaultYear}-${String(i + 1).padStart(3, '0')}`
    ).trim();

    const refKey = refProgramId.toLowerCase();
    const isDuplicate = existingSet.has(refKey) || seenInBatch.has(refKey);
    seenInBatch.add(refKey);

    const activityName = String(
      e.nama_kegiatan ||
        e.program_kegiatan ||
        e.kegiatan ||
        e.namaKegiatan ||
        e.program ||
        e.activityName ||
        'Kegiatan RKAS'
    ).trim();
    const itemName = String(
      e.uraian_belanja || e.uraian || e.deskripsi || e.itemName || activityName
    ).trim();

    const qtyRaw = parseNumericString(e.volume ?? e.vol ?? e.qty ?? e.jumlah ?? 1);
    const qty = qtyRaw > 0 ? qtyRaw : 1;
    const unit = String(e.satuan || e.unit || 'Paket').trim();
    const unitPriceRaw = parseNumericString(
      e.harga_satuan ?? e.harga ?? e.tarif ?? e.hargaSatuan ?? e.unitPrice ?? 0
    );
    const totalRaw = parseNumericString(
      e.total_anggaran ?? e.nominal ?? e.pagu ?? e.anggaran ?? e.totalAnggaran ?? 0
    );

    const totalBruto = totalRaw > 0 ? Math.round(totalRaw) : Math.round(qty * unitPriceRaw);
    const unitPrice =
      unitPriceRaw > 0 ? Math.round(unitPriceRaw) : Math.round(totalBruto / Math.max(1, qty));

    const noteText = String(e.ringkasan_keputusan || e.catatan || e.keputusan || '').trim();
    const rawKategoriBelanja = String(
      e.jenis_belanja ?? e.kategori_belanja ?? e.category ?? e.kategori ?? e.kategoriBelanja ?? ''
    ).trim();

    const accountCode = inferAccountCodeFromEntry(
      e.kode_rekening || e.kode_rek || e.rekening || e.kodeRekening || e.accountCode,
      rawKategoriBelanja,
      `${activityName} ${itemName}`,
      noteText,
      unitPrice
    );

    const kodeKegiatan = String(e.kode_kegiatan || e.kodeKegiatan || '').trim() || undefined;
    const komponenBosp =
      String(e.komponen_bosp || e.komponen || '').trim() ||
      (e.komponenBOSPId !== undefined && e.komponenBOSPId !== null
        ? `K-${String(e.komponenBOSPId).padStart(2, '0')}`
        : undefined);

    const snpStandard =
      mapSnpCodeToLabel(e.standar_snp || e.snp || e.snpCode || e.snpStandard) || SNP_STANDARDS[2];

    const category: SpendingCategory =
      /non-?kapitalisasi|5\.1\.02/i.test(noteText) && !/honorarium/i.test(rawKategoriBelanja)
        ? 'Belanja Barang & Jasa'
        : inferSpendingCategory(rawKategoriBelanja, accountCode);

    const itemYear = parseSchoolYear(e.tahun_anggaran || e.fiscalYear) || defaultYear;
    const explicitDateRaw = e.bulan_rencana ?? e.tanggal ?? e.date;
    const explicitTahapRaw = e.tahap_pencairan ?? e.tahap ?? e.periode;

    let tahap: 1 | 2;
    let date: string;
    if (explicitDateRaw !== undefined && String(explicitDateRaw).trim() !== '') {
      tahap = normalizeTahap(explicitTahapRaw);
      date = normalizeBulanRencana(explicitDateRaw, itemYear, tahap);
    } else {
      const sched = inferScheduleFromNote(noteText, itemYear, explicitTahapRaw);
      tahap = sched.tahap;
      date = sched.date;
    }

    const fundingSource = normalizeFundingSource(e.sumber_dana ?? e.dana ?? e.fundingSource);
    const mode = normalizeModeSpj(
      e.mode_spj_default ?? e.mode_spj ?? e.mode,
      category,
      activityName
    );

    const extraMeta: string[] = [];
    if (e.indikatorPBD) extraMeta.push(`PBD: ${String(e.indikatorPBD).trim()}`);
    if (e.pengusul) extraMeta.push(`Pengusul: ${String(e.pengusul).trim()}`);
    const ringkasanKeputusan =
      [noteText, extraMeta.length > 0 ? extraMeta.join(' · ') : ''].filter(Boolean).join(' — ') ||
      undefined;

    parsedItems.push({
      id: `rkas-${i}-${refProgramId}`,
      refProgramId,
      fiscalYear: itemYear,
      tahap,
      fundingSource,
      accountCode,
      kodeKegiatan,
      komponenBosp,
      category,
      activityName,
      snpStandard,
      itemName,
      qty,
      unit,
      unitPrice,
      totalBruto,
      date,
      mode,
      ringkasanKeputusan,
      isDuplicate,
    });
  }

  if (parsedItems.length === 0) {
    return { ok: false, error: 'Tidak ada baris kegiatan valid yang dapat dibaca.' };
  }

  return {
    ok: true,
    items: parsedItems,
    fiscalYear: defaultYear,
    profileSync,
    profilSekolahRaw: profilRaw,
    dataRapatRkas,
    raporPendidikan,
  };
}

export interface ArkasColumnMap {
  receiptNumber: number;
  date: number;
  accountCode: number;
  kodeKegiatan: number;
  activity: number;
  qty: number;
  unit: number;
  unitPrice: number;
  total: number;
  category: number;
  tahap: number;
  fundingSource: number;
}

export function autoMatchArkasColumns(headerRow: string[]): ArkasColumnMap {
  const norm = headerRow.map((h) =>
    String(h ?? '')
      .toLowerCase()
      .replace(/[._-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );

  const find = (patterns: RegExp[], used = new Set<number>()): number => {
    for (const pat of patterns) {
      const idx = norm.findIndex((h, i) => !used.has(i) && pat.test(h));
      if (idx >= 0) {
        used.add(idx);
        return idx;
      }
    }
    return -1;
  };

  const used = new Set<number>();
  return {
    receiptNumber: find([/\bno\s*bukti\b/, /\bnomor\s*bukti\b/, /\bno\s*bku\b/, /\bbukti\b/], used),
    date: find([/\btanggal\b/, /\btgl\b/, /\bdate\b/], used),
    accountCode: find([/\bkode\s*rekening\b/, /\bkode\s*rek\b/, /\brekening\b/], used),
    kodeKegiatan: find([/\bkode\s*kegiatan\b/, /\bkd\s*keg\b/], used),
    activity: find([/\buraian\s*kegiatan\b/, /\bnama\s*kegiatan\b/, /\buraian\b/, /\bkegiatan\b/, /\bdeskripsi\b/], used),
    qty: find([/\bvolume\b/, /\bvol\b/, /\bqty\b/, /\bkuantitas\b/], used),
    unit: find([/\bsatuan\b/, /\bunit\b/], used),
    unitPrice: find([/\bharga\s*satuan\b/, /\bharga\b/, /\btarif\b/], used),
    total: find([/\btotal\b/, /\bjumlah\b/, /\bnominal\b/, /\bpengeluaran\b/, /\brealisasi\b/], used),
    category: find([/\bjenis\s*belanja\b/, /\bkategori\s*belanja\b/, /\bkategori\b/, /\bjenis\b/], used),
    tahap: find([/\btahap\b/, /\bperiode\b/], used),
    fundingSource: find([/\bsumber\s*dana\b/, /\bdana\b/], used),
  };
}

export function validateBackupJson(raw: unknown): {
  ok: boolean;
  error?: string;
  payload?: AppDatabase;
} {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Format file cadangan tidak valid.' };
  }
  const obj = raw as Record<string, unknown>;
  if (!obj.settings || typeof obj.settings !== 'object') {
    return { ok: false, error: 'Bagian "settings" tidak ditemukan dalam file cadangan.' };
  }
  if (!Array.isArray(obj.transactions)) {
    return { ok: false, error: 'Bagian "transactions" harus berupa daftar array.' };
  }
  if (!Array.isArray(obj.vendors)) {
    return { ok: false, error: 'Bagian "vendors" harus berupa daftar array.' };
  }
  if (!Array.isArray(obj.gtkMembers)) {
    return { ok: false, error: 'Bagian "gtkMembers" harus berupa daftar array.' };
  }

  return {
    ok: true,
    payload: obj as unknown as AppDatabase,
  };
}

export function computeNextReceiptNumber(
  pattern: string,
  transactions: Transaction[],
  dateStr: string,
  tahap: 1 | 2,
  fallbackSeq: number
): string {
  const seq = Math.max(fallbackSeq, transactions.length + 1);
  return generateDocNumber(pattern, seq, dateStr, tahap);
}
