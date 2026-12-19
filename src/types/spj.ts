export type UserRole = 'bendahara' | 'kepsek';

export type TransactionStatus =
  | 'draft'
  | 'menunggu'
  | 'revisi'
  | 'disetujui';

export type TransactionMode = 'barang_jasa' | 'honorarium' | 'sppd';

export type SpendingCategory =
  | 'Belanja Pegawai'
  | 'Belanja Barang & Jasa'
  | 'Belanja Modal';

export type FundingSource = 'BOSP Reguler' | 'BOSP Kinerja';

export type DocTemplateId =
  | 'sampul'
  | 'kuitansi'
  | 'model_a2'
  | 'nota_pesanan'
  | 'invoice'
  | 'bast'
  | 'daftar_honor'
  | 'sppd'
  | 'dokumentasi'
  | 'sptjm';

export interface KopLine {
  id: string;
  text: string;
  fontSizePt: number;
  bold: boolean;
  italic?: boolean;
  align: 'left' | 'center' | 'right';
}

export interface Signatory {
  roleLabel: string;
  name: string;
  idLabel: string;
  idNumber: string;
}

export interface SchoolProfile {
  name: string;
  npsn: string;
  foundation: string;
  address: string;
  city: string;
  postalCode: string;
  phone: string;
  email: string;
  logoLeftDataUrl: string;
  logoRightDataUrl: string;
  kopLines: KopLine[];
  signatories: {
    kepsek: Signatory;
    bendahara: Signatory;
    komite: Signatory;
    yayasan: Signatory;
  };
}

export interface TaxRatesConfig {
  ppnPercent: number;
  pph21Percent: number;
  pph22Percent: number;
  pph23Percent: number;
}

export interface UserAccount {
  role: UserRole;
  displayName: string;
  username: string;
  password: string;
}

export interface Vendor {
  id: string;
  name: string;
  ownerName: string;
  address: string;
  npwp: string;
  bankName: string;
  bankAccount: string;
  phone: string;
}

export interface GtkMember {
  id: string;
  name: string;
  roleTitle: string;
  niyOrNip: string;
  npwp: string;
  bankName: string;
  bankAccount: string;
  phone: string;
}

export interface TransactionItem {
  id: string;
  name: string;
  qty: number;
  unit: string;
  unitPrice: number;
}

export interface HonorItem {
  id: string;
  recipientName: string;
  roleTitle: string;
  volume: number;
  unitLabel: string;
  rate: number;
  pphPercent: number;
}

export interface SppdItem {
  id: string;
  personName: string;
  position: string;
  destination: string;
  startDate: string;
  endDate: string;
  purpose: string;
  transportCost: number;
  dailyAllowance: number;
  lodgingCost: number;
}

export interface TaxConfig {
  ppnEnabled: boolean;
  ppnPercent: number;
  pph21Enabled: boolean;
  pph21Percent: number;
  pph22Enabled: boolean;
  pph22Percent: number;
  pph23Enabled: boolean;
  pph23Percent: number;
}

export interface SpjChecklist {
  notaStruk: boolean;
  buktiTransfer: boolean;
  fakturInvoice: boolean;
  suratPesanan: boolean;
  bast: boolean;
  daftarHonor: boolean;
  sppdSuratTugas: boolean;
  buktiPajak: boolean;
  dokumentasiFoto: boolean;
}

export interface DocPhoto {
  id: string;
  dataUrl: string;
  caption: string;
  takenAt: string;
  watermarked: boolean;
}

export interface ArchiveMeta {
  folderNumber: string;
  notes: string;
  driveUrl: string;
  extraScans: Array<{
    id: string;
    name: string;
    dataUrl: string;
    uploadedAt: string;
  }>;
}

export interface VerificationLog {
  id: string;
  at: string;
  byRole: UserRole;
  byName: string;
  action: 'dibuat' | 'diajukan' | 'revisi' | 'disetujui' | 'dibuka';
  note?: string;
}

export interface Transaction {
  id: string;
  fiscalYear: number;
  tahap: 1 | 2;
  fundingSource: FundingSource;
  category: SpendingCategory;
  mode: TransactionMode;
  accountCode: string;
  receiptNumber: string;
  orderNumber: string;
  bastNumber: string;
  sppdNumber: string;
  date: string;
  paidStatus: 'Lunas' | 'Belum Lunas';
  paidDate: string;
  activityName: string;
  snpStandard: string;
  vendorId?: string;
  vendorName: string;
  vendorAddress: string;
  vendorNpwp: string;
  vendorBank: string;
  vendorOwner: string;
  procurementType: 'Barang' | 'Jasa';
  description: string;
  items: TransactionItem[];
  honorItems: HonorItem[];
  sppdItems: SppdItem[];
  taxes: TaxConfig;
  checklist: SpjChecklist;
  photos: DocPhoto[];
  status: TransactionStatus;
  revisionNote?: string;
  approvedAt?: string;
  approvedBy?: string;
  validationCode?: string;
  archive: ArchiveMeta;
  refProgramId?: string;
  kodeKegiatan?: string;
  komponenBosp?: string;
  ringkasanKeputusan?: string;
  logs: VerificationLog[];
  createdAt: string;
  updatedAt: string;
}

export interface RkasPlanItem {
  id: string;
  refProgramId: string;
  fiscalYear: number;
  tahap: 1 | 2;
  fundingSource: FundingSource;
  accountCode: string;
  kodeKegiatan?: string;
  komponenBosp?: string;
  category: SpendingCategory;
  activityName: string;
  snpStandard: string;
  itemName: string;
  qty: number;
  unit: string;
  unitPrice: number;
  totalBruto: number;
  date: string;
  mode: TransactionMode;
  ringkasanKeputusan?: string;
  isDuplicate?: boolean;
}

export interface SimBospProfileSync {
  schoolName?: string;
  npsn?: string;
  fiscalYear?: number;
  paguTotalBosp?: number;
  jumlahSiswa?: number;
  satuanBiayaBosp?: number;
  signatories?: {
    kepsek?: Partial<Signatory>;
    bendahara?: Partial<Signatory>;
    komite?: Partial<Signatory>;
    yayasan?: Partial<Signatory>;
  };
}

export interface SimBospContextRef {
  importedAt: string;
  profilSekolah?: Record<string, unknown>;
  dataRapatRkas?: unknown;
  raporPendidikan?: unknown;
}

export interface AppSettings {
  school: SchoolProfile;
  defaultFiscalYear: number;
  availableYears: number[];
  budgetByYear: Record<number, { reguler: number; kinerja: number }>;
  numberingPattern: string;
  nextSequence: number;
  defaultTaxRates: TaxRatesConfig;
  defaultPrintDocs: Record<DocTemplateId, boolean>;
  printFontFamily: 'serif' | 'sans';
  printFontSizePt: number;
  accounts: UserAccount[];
}

export interface AppDatabase {
  schemaVersion: number;
  settings: AppSettings;
  vendors: Vendor[];
  gtkMembers: GtkMember[];
  transactions: Transaction[];
  simBospContext?: SimBospContextRef;
  lastSavedAt: string;
}

export type ActiveNav =
  | 'dashboard'
  | 'transactions'
  | 'archive'
  | 'master'
  | 'settings';
