import React, { useMemo, useState } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  FileJson,
  CheckSquare,
  Download,
  AlertTriangle,
  CheckCircle2,
  Info,
  CopyCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { RkasPlanItem, Transaction } from '../types/spj';
import {
  SNP_STANDARDS,
  autoMatchArkasColumns,
  formatRupiah,
  generateDocNumber,
  getTransactionFinancials,
  inferSpendingCategory,
  normalizeBulanRencana,
  normalizeFundingSource,
  normalizeModeSpj,
  normalizeTahap,
  parseDelimitedTable,
  parseNumericString,
  validateSimBospJson,
  type ArkasColumnMap,
  type SimBospParseResult,
} from '../utils/spjLogic';
import {
  SAMPLE_SIM_BOSP_ALSIX_PAYLOAD,
  downloadArkasTemplateExcel,
  downloadSimBospSampleJson,
  readSpreadsheetFile,
} from '../utils/exportExcel';

interface ImportModalProps {
  onClose: () => void;
  onImport: (txs: Transaction[]) => void;
}

const SAMPLE_ARKAS_PASTE = [
  'No. Bukti\tTanggal\tKode Rekening\tKode Kegiatan\tUraian Kegiatan\tVolume\tSatuan\tHarga Satuan\tTotal\tJenis Belanja\tTahap\tSumber Dana',
  '009/BKU/2027\t2027-03-20\t5.1.02.01.01.0024\t06.05.01\tPembelian Spidol & Penghapus Kelas\t10\tPak\t85000\t850000\tBelanja Barang & Jasa\tTahap 1\tBOSP Reguler',
  '010/BKU/2027\t2027-03-22\t5.1.02.02.01.0013\t04.06.02\tHonorarium Pelatih Ekstrakurikuler Pramuka\t4\tPertemuan\t350000\t1400000\tBelanja Pegawai\tTahap 1\tBOSP Reguler',
  '011/BKU/2027\t2027-08-14\t5.2.05.01.01.0001\t05.02.03\tPengadaan Buku Pengayaan Literasi Perpustakaan\t25\tEksemplar\t92000\t2300000\tBelanja Modal\tTahap 2\tBOSP Reguler',
].join('\n');

const ARKAS_FIELD_CONFIG: Array<{ key: keyof ArkasColumnMap; label: string }> = [
  { key: 'receiptNumber', label: 'No. Bukti' },
  { key: 'date', label: 'Tanggal' },
  { key: 'accountCode', label: 'Kode Rekening' },
  { key: 'kodeKegiatan', label: 'Kode Kegiatan' },
  { key: 'activity', label: 'Uraian Kegiatan' },
  { key: 'qty', label: 'Volume' },
  { key: 'unit', label: 'Satuan' },
  { key: 'unitPrice', label: 'Harga Satuan' },
  { key: 'total', label: 'Total' },
  { key: 'category', label: 'Jenis Belanja' },
  { key: 'tahap', label: 'Tahap' },
  { key: 'fundingSource', label: 'Sumber Dana' },
];

const EMPTY_ARKAS_MAP: ArkasColumnMap = {
  receiptNumber: -1,
  date: -1,
  accountCode: -1,
  kodeKegiatan: -1,
  activity: -1,
  qty: -1,
  unit: -1,
  unitPrice: -1,
  total: -1,
  category: -1,
  tahap: -1,
  fundingSource: -1,
};

const MODE_LABELS: Record<Transaction['mode'], string> = {
  barang_jasa: 'Barang/Jasa',
  honorarium: 'Honorarium',
  sppd: 'SPPD',
};

export function ImportModal({ onClose, onImport }: ImportModalProps) {
  const { db, activeYear, setActiveYear, session, notify, updateSettings, saveSimBospContext } =
    useApp();
  const [tab, setTab] = useState<'simbosp' | 'arkas'>('simbosp');

  // ARKAS state
  const [pasteText, setPasteText] = useState('');
  const [rows, setRows] = useState<string[][]>([]);
  const [hasHeader, setHasHeader] = useState(true);
  const [colMap, setColMap] = useState<ArkasColumnMap>(EMPTY_ARKAS_MAP);
  const [selectedArkas, setSelectedArkas] = useState<Record<number, boolean>>({});

  // SIM-BOSP JSON state
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState('');
  const [simResult, setSimResult] = useState<SimBospParseResult | null>(null);
  const [simItems, setSimItems] = useState<RkasPlanItem[]>([]);
  const [selectedSim, setSelectedSim] = useState<Record<string, boolean>>({});
  const [syncProfile, setSyncProfile] = useState(true);

  const headers = rows.length > 0 ? rows[0] : [];
  const dataRows = hasHeader ? rows.slice(1) : rows;

  const existingRefIds = useMemo(
    () => db.transactions.map((t) => t.refProgramId || '').filter(Boolean),
    [db.transactions]
  );

  const targetYear = simResult?.fiscalYear || activeYear;
  const activePagu = useMemo(() => {
    if (tab === 'simbosp' && syncProfile && simResult?.profileSync?.paguTotalBosp) {
      return simResult.profileSync.paguTotalBosp;
    }
    const cfg = db.settings.budgetByYear[targetYear];
    return (cfg?.reguler || 0) + (cfg?.kinerja || 0);
  }, [tab, syncProfile, simResult, db.settings.budgetByYear, targetYear]);

  const existingRealisasiForTargetYear = useMemo(
    () =>
      db.transactions
        .filter((t) => t.fiscalYear === targetYear)
        .reduce((sum, t) => sum + getTransactionFinancials(t).bruto, 0),
    [db.transactions, targetYear]
  );

  const getCell = (row: string[], colIdx: number) =>
    colIdx >= 0 && colIdx < row.length ? String(row[colIdx] ?? '').trim() : '';

  const parseArkasRow = (r: string[], i: number) => {
    const rawDate = getCell(r, colMap.date);
    const tahap = normalizeTahap(getCell(r, colMap.tahap));
    const dateStr = rawDate
      ? normalizeBulanRencana(rawDate, activeYear, tahap)
      : `${activeYear}-${tahap === 2 ? '07' : '03'}-15`;
    const accountCode = getCell(r, colMap.accountCode) || '5.1.02.01.01.0024';
    const kodeKegiatan = getCell(r, colMap.kodeKegiatan) || undefined;
    const activity = getCell(r, colMap.activity) || `Transaksi Impor ARKAS #${i + 1}`;
    const qtyRaw = parseNumericString(getCell(r, colMap.qty) || '1');
    const qty = qtyRaw > 0 ? qtyRaw : 1;
    const unit = getCell(r, colMap.unit) || 'Paket';
    const priceRaw = parseNumericString(getCell(r, colMap.unitPrice));
    const totalRaw = parseNumericString(getCell(r, colMap.total));
    const totalBruto = totalRaw > 0 ? Math.round(totalRaw) : Math.round(qty * priceRaw);
    const unitPrice =
      priceRaw > 0 ? Math.round(priceRaw) : Math.round(totalBruto / Math.max(1, qty));
    const category = inferSpendingCategory(getCell(r, colMap.category), accountCode);
    const fundingSource = normalizeFundingSource(getCell(r, colMap.fundingSource));
    const mode = normalizeModeSpj('', category, activity);
    const receiptNumber = getCell(r, colMap.receiptNumber);
    return {
      receiptNumber,
      dateStr,
      accountCode,
      kodeKegiatan,
      activity,
      qty,
      unit,
      unitPrice,
      totalBruto,
      category,
      tahap,
      fundingSource,
      mode,
    };
  };

  const selectedSimSummary = useMemo(() => {
    const chosen = simItems.filter((it) => selectedSim[it.id]);
    const totalNominal = chosen.reduce((sum, it) => sum + it.totalBruto, 0);
    const duplicateCount = simItems.filter((it) => it.isDuplicate).length;
    return { count: chosen.length, totalNominal, duplicateCount };
  }, [simItems, selectedSim]);

  const selectedArkasSummary = useMemo(() => {
    let count = 0;
    let totalNominal = 0;
    dataRows.forEach((r, idx) => {
      if (!selectedArkas[idx]) return;
      count += 1;
      totalNominal += parseArkasRow(r, idx).totalBruto;
    });
    return { count, totalNominal };
  }, [dataRows, selectedArkas, colMap, activeYear]);

  const loadArkasRows = (parsed: string[][]) => {
    if (parsed.length === 0) {
      notify('Data tabel kosong atau tidak terbaca.', 'error');
      return;
    }
    setRows(parsed);
    const matched = autoMatchArkasColumns(parsed[0]);
    setColMap(matched);
    const matchedCount = Object.values(matched).filter((v) => v >= 0).length;
    const initialSel: Record<number, boolean> = {};
    const body = hasHeader ? parsed.slice(1) : parsed;
    body.forEach((_, idx) => {
      initialSel[idx] = true;
    });
    setSelectedArkas(initialSel);
    notify(
      `${body.length} baris dibaca · ${matchedCount} dari 12 kolom otomatis dicocokkan.`,
      'success'
    );
  };

  const handleArkasFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readSpreadsheetFile(file);
      loadArkasRows(parsed);
    } catch {
      notify('Gagal membaca file Excel/CSV. Pastikan format valid.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleParsePaste = () => {
    const parsed = parseDelimitedTable(pasteText);
    loadArkasRows(parsed);
  };

  const buildDraftTransaction = (params: {
    id: string;
    seq: number;
    fiscalYear: number;
    tahap: 1 | 2;
    fundingSource: Transaction['fundingSource'];
    category: Transaction['category'];
    mode: Transaction['mode'];
    accountCode: string;
    kodeKegiatan?: string;
    komponenBosp?: string;
    refProgramId?: string;
    ringkasanKeputusan?: string;
    receiptNumber?: string;
    dateStr: string;
    activityName: string;
    snpStandard: string;
    itemName: string;
    qty: number;
    unit: string;
    unitPrice: number;
    totalBruto: number;
    sourceLabel: string;
    folderNumber: string;
    archiveNotes: string;
    now: string;
  }): Transaction => {
    const receiptNumber =
      params.receiptNumber ||
      generateDocNumber(db.settings.numberingPattern, params.seq, params.dateStr, params.tahap);

    const isHonor = params.mode === 'honorarium';
    const isSppd = params.mode === 'sppd';

    return {
      id: params.id,
      fiscalYear: params.fiscalYear,
      tahap: params.tahap,
      fundingSource: params.fundingSource,
      category: params.category,
      mode: params.mode,
      accountCode: params.accountCode,
      kodeKegiatan: params.kodeKegiatan,
      komponenBosp: params.komponenBosp,
      refProgramId: params.refProgramId,
      ringkasanKeputusan: params.ringkasanKeputusan,
      receiptNumber,
      orderNumber: generateDocNumber(
        '{NO}/SP-BOSP/SMPIA6/{BLN_ROMAWI}/{TAHUN}',
        params.seq,
        params.dateStr,
        params.tahap
      ),
      bastNumber: generateDocNumber(
        '{NO}/BAST-BOSP/SMPIA6/{BLN_ROMAWI}/{TAHUN}',
        params.seq,
        params.dateStr,
        params.tahap
      ),
      sppdNumber: isSppd
        ? generateDocNumber(
            '{NO}/ST-SPPD/SMPIA6/{BLN_ROMAWI}/{TAHUN}',
            params.seq,
            params.dateStr,
            params.tahap
          )
        : '',
      date: params.dateStr,
      paidStatus: 'Belum Lunas',
      paidDate: '',
      activityName: params.activityName,
      snpStandard: params.snpStandard,
      vendorName: isHonor
        ? 'Daftar Penerima Honorarium (Lengkapi GTK)'
        : isSppd
          ? 'Pelaksana Perjalanan Dinas (Lengkapi GTK)'
          : 'Menunggu Penetapan Rekanan',
      vendorAddress: '',
      vendorNpwp: '',
      vendorBank: '',
      vendorOwner: '',
      procurementType: isHonor || isSppd ? 'Jasa' : 'Barang',
      description: params.ringkasanKeputusan
        ? `${params.itemName} — ${params.ringkasanKeputusan}`
        : `Ditarik dari ${params.sourceLabel}: ${params.itemName}`,
      items:
        !isHonor && !isSppd
          ? [
              {
                id: `it-${params.id}`,
                name: params.itemName,
                qty: params.qty,
                unit: params.unit,
                unitPrice: params.unitPrice,
              },
            ]
          : [],
      honorItems: isHonor
        ? [
            {
              id: `hn-${params.id}`,
              recipientName: 'Daftar Penerima Honorarium',
              roleTitle: 'Narasumber / Pelatih',
              volume: params.qty,
              unitLabel: params.unit,
              rate: params.unitPrice,
              pphPercent: db.settings.defaultTaxRates.pph21Percent,
            },
          ]
        : [],
      sppdItems: isSppd
        ? [
            {
              id: `sp-${params.id}`,
              personName: 'Pelaksana SPPD',
              position: 'Pegawai / Kepala Sekolah',
              destination: 'Kota Bekasi',
              startDate: params.dateStr,
              endDate: params.dateStr,
              purpose: params.itemName,
              transportCost: params.totalBruto,
              dailyAllowance: 0,
              lodgingCost: 0,
            },
          ]
        : [],
      taxes: {
        ppnEnabled: false,
        ppnPercent: db.settings.defaultTaxRates.ppnPercent,
        pph21Enabled: false,
        pph21Percent: db.settings.defaultTaxRates.pph21Percent,
        pph22Enabled: false,
        pph22Percent: db.settings.defaultTaxRates.pph22Percent,
        pph23Enabled: false,
        pph23Percent: db.settings.defaultTaxRates.pph23Percent,
      },
      checklist: {
        notaStruk: false,
        buktiTransfer: false,
        fakturInvoice: false,
        suratPesanan: false,
        bast: false,
        daftarHonor: false,
        sppdSuratTugas: false,
        buktiPajak: false,
        dokumentasiFoto: false,
      },
      photos: [],
      status: 'draft',
      archive: {
        folderNumber: params.folderNumber,
        notes: params.archiveNotes,
        driveUrl: '',
        extraScans: [],
      },
      logs: [
        {
          id: `lg-${params.id}`,
          at: params.now,
          byRole: session?.role || 'bendahara',
          byName: session?.displayName || 'Bendahara BOSP',
          action: 'dibuat',
          note: `Diimpor sebagai Draft dari ${params.sourceLabel}.`,
        },
      ],
      createdAt: params.now,
      updatedAt: params.now,
    };
  };

  const handleConfirmArkas = () => {
    const chosen = dataRows
      .map((r, idx) => ({ r, idx }))
      .filter(({ idx }) => selectedArkas[idx]);
    if (chosen.length === 0) {
      notify('Pilih minimal satu baris untuk diimpor.', 'error');
      return;
    }

    const now = new Date().toISOString();
    const baseSeq = db.settings.nextSequence;
    const txs = chosen.map(({ r, idx }, i) => {
      const p = parseArkasRow(r, idx);
      return buildDraftTransaction({
        id: `tx-arkas-${Date.now()}-${i}`,
        seq: baseSeq + i,
        fiscalYear: activeYear,
        tahap: p.tahap,
        fundingSource: p.fundingSource,
        category: p.category,
        mode: p.mode,
        accountCode: p.accountCode,
        kodeKegiatan: p.kodeKegiatan,
        receiptNumber: p.receiptNumber || undefined,
        dateStr: p.dateStr,
        activityName: p.activity,
        snpStandard: SNP_STANDARDS[2],
        itemName: p.activity,
        qty: p.qty,
        unit: p.unit,
        unitPrice: p.unitPrice,
        totalBruto: p.totalBruto,
        sourceLabel: 'ARKAS Excel/CSV',
        folderNumber: `ORD-ARKAS/THP${p.tahap}/${activeYear}`,
        archiveNotes: 'Hasil impor Excel/CSV ARKAS — lengkapi data rekanan & pajak.',
        now,
      });
    });

    onImport(txs);
  };

  const handleParseSimJson = (rawText: string) => {
    setJsonError('');
    try {
      const parsed = JSON.parse(rawText);
      const result = validateSimBospJson(parsed, existingRefIds);
      if (!result.ok || !result.items) {
        setJsonError(result.error || 'Struktur JSON tidak valid.');
        setSimResult(null);
        setSimItems([]);
        return;
      }
      setSimResult(result);
      setSimItems(result.items);
      const sel: Record<string, boolean> = {};
      result.items.forEach((it) => {
        sel[it.id] = !it.isDuplicate;
      });
      setSelectedSim(sel);
      const dupCount = result.items.filter((x) => x.isDuplicate).length;
      notify(
        dupCount > 0
          ? `${result.items.length} kegiatan dibaca (${dupCount} terdeteksi duplikat & dilewati otomatis).`
          : `${result.items.length} kegiatan RKAS siap ditarik.`,
        'success'
      );
    } catch {
      setJsonError('Teks bukan format JSON yang valid. Periksa tanda kutip, kurung, atau koma.');
      setSimResult(null);
      setSimItems([]);
    }
  };

  const handleSimFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setJsonText(text);
    handleParseSimJson(text);
    e.target.value = '';
  };

  const handleConfirmSim = () => {
    const chosen = simItems.filter((it) => selectedSim[it.id]);
    if (chosen.length === 0) {
      notify('Pilih minimal satu item RKAS untuk diimpor.', 'error');
      return;
    }

    const now = new Date().toISOString();
    const baseSeq = db.settings.nextSequence;

    // 1. Save context reference (profil_sekolah, data_rapat_rkas, rapor_pendidikan) to IndexedDB
    if (
      simResult?.profilSekolahRaw ||
      simResult?.dataRapatRkas !== undefined ||
      simResult?.raporPendidikan !== undefined
    ) {
      saveSimBospContext({
        importedAt: now,
        profilSekolah: simResult.profilSekolahRaw,
        dataRapatRkas: simResult.dataRapatRkas,
        raporPendidikan: simResult.raporPendidikan,
      });
    }

    // 2. Optionally sync school profile, pagu BOSP, and 4 signatories
    if (syncProfile && simResult?.profileSync) {
      const ps = simResult.profileSync;
      const syncYear = ps.fiscalYear || activeYear;
      updateSettings((prev) => {
        const prevBudget = prev.budgetByYear[syncYear] || { reguler: 0, kinerja: 0 };
        const nextBudgetByYear = {
          ...prev.budgetByYear,
          ...(ps.paguTotalBosp && ps.paguTotalBosp > 0
            ? {
                [syncYear]: {
                  reguler: Math.round(ps.paguTotalBosp),
                  kinerja: prevBudget.kinerja,
                },
              }
            : {}),
        };
        const availableYears = prev.availableYears.includes(syncYear)
          ? prev.availableYears
          : [...prev.availableYears, syncYear].sort((a, b) => a - b);

        return {
          ...prev,
          availableYears,
          budgetByYear: nextBudgetByYear,
          school: {
            ...prev.school,
            name: ps.schoolName || prev.school.name,
            npsn: ps.npsn || prev.school.npsn,
            signatories: {
              kepsek: ps.signatories?.kepsek
                ? { ...prev.school.signatories.kepsek, ...ps.signatories.kepsek }
                : prev.school.signatories.kepsek,
              bendahara: ps.signatories?.bendahara
                ? { ...prev.school.signatories.bendahara, ...ps.signatories.bendahara }
                : prev.school.signatories.bendahara,
              komite: ps.signatories?.komite
                ? { ...prev.school.signatories.komite, ...ps.signatories.komite }
                : prev.school.signatories.komite,
              yayasan: ps.signatories?.yayasan
                ? { ...prev.school.signatories.yayasan, ...ps.signatories.yayasan }
                : prev.school.signatories.yayasan,
            },
          },
        };
      });
      if (ps.fiscalYear) {
        setActiveYear(ps.fiscalYear);
      }
    }

    // 3. Create Draft transactions with auto receipt numbers and mode-appropriate line items
    const txs = chosen.map((it, i) =>
      buildDraftTransaction({
        id: `tx-sim-${Date.now()}-${i}`,
        seq: baseSeq + i,
        fiscalYear: it.fiscalYear,
        tahap: it.tahap,
        fundingSource: it.fundingSource,
        category: it.category,
        mode: it.mode,
        accountCode: it.accountCode,
        kodeKegiatan: it.kodeKegiatan,
        komponenBosp: it.komponenBosp,
        refProgramId: it.refProgramId,
        ringkasanKeputusan: it.ringkasanKeputusan,
        dateStr: it.date,
        activityName: it.activityName,
        snpStandard: it.snpStandard,
        itemName: it.itemName,
        qty: it.qty,
        unit: it.unit,
        unitPrice: it.unitPrice,
        totalBruto: it.totalBruto,
        sourceLabel: 'JSON SIM-BOSP ALSIX',
        folderNumber: `ORD-RKAS/THP${it.tahap}/${it.fiscalYear}`,
        archiveNotes: it.ringkasanKeputusan
          ? `Rencana SIM-BOSP ALSIX (${it.refProgramId}): ${it.ringkasanKeputusan}`
          : `Rencana SIM-BOSP ALSIX (${it.refProgramId}).`,
        now,
      })
    );

    onImport(txs);
  };

  const renderPaguComparison = (selectedTotal: number) => {
    const projected = existingRealisasiForTargetYear + selectedTotal;
    const diff = activePagu - projected;
    const pct = activePagu > 0 ? Math.min(100, Math.round((projected / activePagu) * 100)) : 0;
    const overBudget = activePagu > 0 && projected > activePagu;

    return (
      <div
        className={`rounded-xl border p-3.5 text-xs ${
          overBudget
            ? 'bg-rose-50/70 border-rose-200 text-rose-900'
            : 'bg-emerald-50/60 border-emerald-200 text-slate-800'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 font-semibold">
            {overBudget ? (
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#065F46]" />
            )}
            <span>Perbandingan terhadap Pagu BOSP TA {targetYear}</span>
          </div>
          <span className="font-bold tabular-nums">
            Terpilih: {formatRupiah(selectedTotal)}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] mb-2">
          <div className="bg-white/80 rounded-lg px-2.5 py-1.5 border border-slate-200/80">
            <div className="text-slate-500">Pagu BOSP TA {targetYear}</div>
            <div className="font-semibold tabular-nums text-slate-900">
              {formatRupiah(activePagu)}
            </div>
          </div>
          <div className="bg-white/80 rounded-lg px-2.5 py-1.5 border border-slate-200/80">
            <div className="text-slate-500">Proyeksi (Tercatat + Terpilih)</div>
            <div className="font-semibold tabular-nums text-slate-900">
              {formatRupiah(projected)} ({pct}%)
            </div>
          </div>
          <div className="bg-white/80 rounded-lg px-2.5 py-1.5 border border-slate-200/80">
            <div className="text-slate-500">
              {overBudget ? 'Melebihi Pagu' : 'Sisa Pagu Tersedia'}
            </div>
            <div
              className={`font-semibold tabular-nums ${
                overBudget ? 'text-rose-700' : 'text-[#065F46]'
              }`}
            >
              {formatRupiah(Math.abs(diff))}
            </div>
          </div>
        </div>
        <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
          <div
            className={`h-full transition-all ${overBudget ? 'bg-rose-600' : 'bg-[#065F46]'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  };

  const toggleAllSim = (includeDuplicates: boolean) => {
    const next: Record<string, boolean> = {};
    simItems.forEach((it) => {
      next[it.id] = includeDuplicates ? true : !it.isDuplicate;
    });
    setSelectedSim(next);
  };

  return (
    <div
      className="no-print fixed inset-0 z-[95] bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="import-modal-title" className="text-lg font-bold text-slate-900">
              Impor Data Terpadu
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kompatibel langsung dengan JSON SIM-BOSP ALSIX (4 kunci utama) dan Excel/CSV ARKAS.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Tutup modal impor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-2 border-b border-slate-200 flex flex-wrap gap-2 bg-slate-50/50">
          <button
            type="button"
            onClick={() => setTab('simbosp')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              tab === 'simbosp'
                ? 'border-[#065F46] text-[#065F46] bg-white rounded-t-lg'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileJson className="w-4 h-4" />
            JSON SIM-BOSP ALSIX
          </button>
          <button
            type="button"
            onClick={() => setTab('arkas')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              tab === 'arkas'
                ? 'border-[#065F46] text-[#065F46] bg-white rounded-t-lg'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            Excel / CSV ARKAS
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {tab === 'simbosp' ? (
            <>
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  Pilih File .json
                  <input type="file" accept=".json" onChange={handleSimFile} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const txt = JSON.stringify(SAMPLE_SIM_BOSP_ALSIX_PAYLOAD, null, 2);
                    setJsonText(txt);
                    handleParseSimJson(txt);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
                >
                  Muat Contoh JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadSimBospSampleJson();
                    notify('Contoh file JSON SIM-BOSP ALSIX berhasil diunduh.', 'info');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C8A045]/50 bg-amber-50/70 hover:bg-amber-50 text-xs font-semibold text-amber-900"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh Contoh JSON SIM-BOSP ALSIX
                </button>
              </div>

              <div className="space-y-2">
                <textarea
                  rows={5}
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  placeholder='Tempel file backup JSON SIM-BOSP ALSIX (school, rkasItems, raporPendidikan, meeting) atau format pemetaan_rkas_bosp_2027...'
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#065F46]/30 focus:border-[#065F46]"
                />
                {jsonError && (
                  <p className="text-xs text-rose-600 font-medium flex items-center gap-1.5" role="alert">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    {jsonError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => handleParseSimJson(jsonText)}
                  disabled={!jsonText.trim()}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:bg-slate-300 text-white text-xs font-semibold"
                >
                  Validasi & Pratinjau JSON
                </button>
              </div>

              {/* Context detected & sync option */}
              {simResult && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700 mr-1">
                      <Info className="w-3.5 h-3.5 text-[#065F46]" />
                      Kunci terdeteksi:
                    </span>
                    {simResult.profilSekolahRaw && (
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-[#065F46] font-medium">
                        Profil Sekolah
                      </span>
                    )}
                    {simResult.dataRapatRkas !== undefined && (
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-[#065F46] font-medium">
                        Data Rapat & RKAS
                      </span>
                    )}
                    {simResult.raporPendidikan !== undefined && (
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-[#065F46] font-medium">
                        Rapor Pendidikan
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-[#065F46] font-medium">
                      Daftar Kegiatan ({simItems.length} item)
                    </span>
                  </div>

                  {simResult.profileSync && (
                    <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={syncProfile}
                        onChange={(e) => setSyncProfile(e.target.checked)}
                        className="accent-[#065F46] mt-0.5"
                      />
                      <div className="text-xs leading-relaxed">
                        <div className="font-semibold text-slate-900">
                          Sinkronkan Profil Sekolah & 4 Penandatangan dari JSON
                        </div>
                        <div className="text-slate-600">
                          {simResult.profileSync.schoolName || '-'} · NPSN{' '}
                          {simResult.profileSync.npsn || '-'} · TA{' '}
                          {simResult.profileSync.fiscalYear || targetYear}
                          {simResult.profileSync.paguTotalBosp
                            ? ` · Pagu ${formatRupiah(simResult.profileSync.paguTotalBosp)}`
                            : ''}
                          {simResult.profileSync.jumlahSiswa && simResult.profileSync.satuanBiayaBosp
                            ? ` (${simResult.profileSync.jumlahSiswa} siswa × ${formatRupiah(simResult.profileSync.satuanBiayaBosp)})`
                            : ''}
                        </div>
                      </div>
                    </label>
                  )}

                  {(simResult.dataRapatRkas !== undefined ||
                    simResult.raporPendidikan !== undefined) && (
                    <p className="text-[11px] text-slate-500">
                      Riwayat rapat pengesahan RKAS (
                      <code className="font-mono text-slate-700 bg-slate-200/60 px-1 rounded">
                        data_rapat_rkas
                      </code>
                      ) dan konteks PBD (
                      <code className="font-mono text-slate-700 bg-slate-200/60 px-1 rounded">
                        rapor_pendidikan
                      </code>
                      ) akan disimpan otomatis ke penyimpanan lokal perangkat.
                    </p>
                  )}
                </div>
              )}

              {/* Preview Table */}
              {simItems.length > 0 && (
                <div className="space-y-3">
                  {renderPaguComparison(selectedSimSummary.totalNominal)}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800">
                        Pratinjau Item ({selectedSimSummary.count}/{simItems.length} dipilih)
                      </span>
                      {selectedSimSummary.duplicateCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                          <CopyCheck className="w-3 h-3" />
                          {selectedSimSummary.duplicateCount} Duplikat
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleAllSim(false)}
                        className="text-[#065F46] hover:underline font-medium"
                      >
                        Pilih Baru Saja
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleAllSim(true)}
                        className="text-slate-600 hover:underline font-medium"
                      >
                        Pilih Semua
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="w-10 px-3 py-2.5 text-center">Pilih</th>
                          <th className="text-left px-3 py-2.5">ID & Rencana</th>
                          <th className="text-left px-3 py-2.5">Kegiatan & Uraian</th>
                          <th className="text-left px-3 py-2.5">Kategori / Mode</th>
                          <th className="text-right px-3 py-2.5">Total Bruto</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {simItems.map((it) => (
                          <tr
                            key={it.id}
                            className={
                              it.isDuplicate ? 'bg-amber-50/40 hover:bg-amber-50/70' : 'hover:bg-slate-50'
                            }
                          >
                            <td className="px-3 py-2.5 text-center align-top">
                              <input
                                type="checkbox"
                                checked={Boolean(selectedSim[it.id])}
                                onChange={(e) =>
                                  setSelectedSim((prev) => ({
                                    ...prev,
                                    [it.id]: e.target.checked,
                                  }))
                                }
                                className="accent-[#065F46]"
                              />
                            </td>
                            <td className="px-3 py-2.5 align-top whitespace-nowrap">
                              <div className="font-mono font-semibold text-slate-800 flex items-center gap-1.5">
                                {it.refProgramId}
                                {it.isDuplicate && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-sans text-[10px] font-bold">
                                    Duplikat
                                  </span>
                                )}
                              </div>
                              <div className="text-slate-500 mt-0.5">
                                Tahap {it.tahap} · {it.date}
                              </div>
                              <div className="text-slate-500">{it.fundingSource}</div>
                            </td>
                            <td className="px-3 py-2.5 align-top max-w-xs">
                              <div className="font-semibold text-slate-900">{it.activityName}</div>
                              <div className="text-slate-600 mt-0.5">{it.itemName}</div>
                              <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                                {it.accountCode}
                                {it.kodeKegiatan ? ` · Keg ${it.kodeKegiatan}` : ''}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 align-top whitespace-nowrap">
                              <div className="text-slate-800 font-medium">{it.category}</div>
                              <div className="text-[11px] text-[#065F46] font-semibold mt-0.5">
                                Mode: {MODE_LABELS[it.mode]}
                              </div>
                              <div className="text-[11px] text-slate-500 tabular-nums">
                                {it.qty} {it.unit} × {formatRupiah(it.unitPrice)}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 align-top text-right font-semibold tabular-nums whitespace-nowrap text-slate-900">
                              {formatRupiah(it.totalBruto)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  Pilih File .xlsx / .csv
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleArkasFile}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setPasteText(SAMPLE_ARKAS_PASTE)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
                >
                  Isi Contoh Data Paste
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadArkasTemplateExcel();
                    notify('Template Excel ARKAS (.xlsx) berhasil diunduh.', 'info');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C8A045]/50 bg-amber-50/70 hover:bg-amber-50 text-xs font-semibold text-amber-900"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh Template Excel ARKAS (.xlsx)
                </button>
                <label className="flex items-center gap-1.5 text-xs text-slate-600 ml-auto">
                  <input
                    type="checkbox"
                    checked={hasHeader}
                    onChange={(e) => setHasHeader(e.target.checked)}
                    className="accent-[#065F46]"
                  />
                  Baris pertama adalah judul kolom
                </label>
              </div>

              <div className="space-y-2">
                <textarea
                  rows={4}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="Atau tempel (paste) tabel tab-separated langsung dari Excel / Google Sheets / CSV di sini..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#065F46]/30 focus:border-[#065F46]"
                />
                <button
                  type="button"
                  onClick={handleParsePaste}
                  disabled={!pasteText.trim()}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:bg-slate-300 text-white text-xs font-semibold"
                >
                  Baca Tabel Paste
                </button>
              </div>

              {rows.length > 0 && (
                <div className="space-y-4 pt-3 border-t border-slate-200">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-800 mb-2">
                      Pemetaan Kolom Otomatis (dapat disesuaikan manual)
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      {ARKAS_FIELD_CONFIG.map((field) => (
                        <div key={field.key}>
                          <label className="block text-slate-600 font-semibold mb-1">
                            {field.label}
                          </label>
                          <select
                            value={colMap[field.key]}
                            onChange={(e) =>
                              setColMap((prev) => ({
                                ...prev,
                                [field.key]: Number(e.target.value),
                              }))
                            }
                            className={`w-full px-2 py-1.5 rounded border bg-white ${
                              colMap[field.key] >= 0
                                ? 'border-emerald-300 text-slate-900'
                                : 'border-slate-300 text-slate-500'
                            }`}
                          >
                            <option value={-1}>— Tidak Dipetakan —</option>
                            {headers.map((h, i) => (
                              <option key={i} value={i}>
                                Kolom {i + 1}: {h.slice(0, 22) || `(kosong)`}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>

                  {renderPaguComparison(selectedArkasSummary.totalNominal)}

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="w-10 px-3 py-2.5 text-center">Pilih</th>
                          <th className="text-left px-3 py-2.5">No. Bukti & Tanggal</th>
                          <th className="text-left px-3 py-2.5">Kode & Uraian Kegiatan</th>
                          <th className="text-left px-3 py-2.5">Jenis / Tahap / Dana</th>
                          <th className="text-right px-3 py-2.5">Total Bruto</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {dataRows.map((r, idx) => {
                          const p = parseArkasRow(r, idx);
                          return (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="px-3 py-2.5 text-center align-top">
                                <input
                                  type="checkbox"
                                  checked={Boolean(selectedArkas[idx])}
                                  onChange={(e) =>
                                    setSelectedArkas((prev) => ({
                                      ...prev,
                                      [idx]: e.target.checked,
                                    }))
                                  }
                                  className="accent-[#065F46]"
                                />
                              </td>
                              <td className="px-3 py-2.5 align-top whitespace-nowrap">
                                <div className="font-semibold tabular-nums text-slate-800">
                                  {p.receiptNumber || '(Otomatis)'}
                                </div>
                                <div className="text-slate-500">{p.dateStr}</div>
                              </td>
                              <td className="px-3 py-2.5 align-top">
                                <div className="font-medium text-slate-900">{p.activity}</div>
                                <div className="text-[11px] font-mono text-slate-500">
                                  {p.accountCode}
                                  {p.kodeKegiatan ? ` · Keg ${p.kodeKegiatan}` : ''}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 align-top whitespace-nowrap">
                                <div className="text-slate-800">{p.category}</div>
                                <div className="text-[11px] text-slate-500">
                                  Tahap {p.tahap} · {p.fundingSource}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 align-top text-right tabular-nums whitespace-nowrap">
                                <div className="font-semibold text-slate-900">
                                  {formatRupiah(p.totalBruto)}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {p.qty} {p.unit} × {formatRupiah(p.unitPrice)}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600 tabular-nums">
            {tab === 'simbosp' && simItems.length > 0 && (
              <span>
                <strong>{selectedSimSummary.count}</strong> item terpilih · Total{' '}
                <strong>{formatRupiah(selectedSimSummary.totalNominal)}</strong>
              </span>
            )}
            {tab === 'arkas' && rows.length > 0 && (
              <span>
                <strong>{selectedArkasSummary.count}</strong> baris terpilih · Total{' '}
                <strong>{formatRupiah(selectedArkasSummary.totalNominal)}</strong>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            {tab === 'simbosp' ? (
              <button
                type="button"
                onClick={handleConfirmSim}
                disabled={selectedSimSummary.count === 0}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] disabled:bg-slate-300 text-white text-sm font-semibold"
              >
                <CheckSquare className="w-4 h-4" />
                Impor RKAS Terpilih ({selectedSimSummary.count})
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConfirmArkas}
                disabled={selectedArkasSummary.count === 0}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] disabled:bg-slate-300 text-white text-sm font-semibold"
              >
                <CheckSquare className="w-4 h-4" />
                Tarik Baris Terpilih ({selectedArkasSummary.count})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
