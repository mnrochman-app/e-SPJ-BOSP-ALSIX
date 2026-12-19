import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Printer,
  FolderOpen,
  Upload,
  ExternalLink,
  Trash2,
  Save,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Transaction } from '../types/spj';
import {
  BULAN_INDO,
  STATUS_LABELS,
  formatRupiah,
  formatTanggalIndo,
  getMonthIndexFromDate,
  getTransactionFinancials,
} from '../utils/spjLogic';
import { exportTransactionsToCsv, exportTransactionsToExcel } from '../utils/exportExcel';
import { compressImageFile } from '../utils/storage';

interface ArchiveViewProps {
  onOpenPrintBundle: (tx: Transaction) => void;
  onOpenSptjm: (txs: Transaction[], label: string, year: number) => void;
}

export function ArchiveView({ onOpenPrintBundle, onOpenSptjm }: ArchiveViewProps) {
  const { db, activeYear, updateTransaction, notify, confirm } = useApp();
  const [periodType, setPeriodType] = useState<'year' | 'tahap1' | 'tahap2' | 'month'>('tahap1');
  const [selectedMonth, setSelectedMonth] = useState<number>(0);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [folderDraft, setFolderDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [driveDraft, setDriveDraft] = useState('');

  const yearTxs = useMemo(
    () => db.transactions.filter((t) => t.fiscalYear === activeYear),
    [db.transactions, activeYear]
  );

  const periodTxs = useMemo(() => {
    if (periodType === 'tahap1') return yearTxs.filter((t) => t.tahap === 1);
    if (periodType === 'tahap2') return yearTxs.filter((t) => t.tahap === 2);
    if (periodType === 'month') {
      return yearTxs.filter((t) => getMonthIndexFromDate(t.date) === selectedMonth);
    }
    return yearTxs;
  }, [yearTxs, periodType, selectedMonth]);

  const periodLabel =
    periodType === 'tahap1'
      ? 'Tahap 1 (Jan–Jun)'
      : periodType === 'tahap2'
        ? 'Tahap 2 (Jul–Des)'
        : periodType === 'month'
          ? `Bulan ${BULAN_INDO[selectedMonth]}`
          : `Setahun Penuh`;

  // Hierarchy: Tahap -> Bulan -> Kegiatan
  const grouped = useMemo(() => {
    const map = new Map<number, Map<number, Transaction[]>>();
    yearTxs.forEach((tx) => {
      const mIdx = getMonthIndexFromDate(tx.date);
      if (!map.has(tx.tahap)) map.set(tx.tahap, new Map());
      const monthMap = map.get(tx.tahap)!;
      if (!monthMap.has(mIdx)) monthMap.set(mIdx, []);
      monthMap.get(mIdx)!.push(tx);
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [yearTxs]);

  const startEditArchive = (tx: Transaction) => {
    setEditingTxId(tx.id);
    setFolderDraft(tx.archive.folderNumber || '');
    setNotesDraft(tx.archive.notes || '');
    setDriveDraft(tx.archive.driveUrl || '');
  };

  const saveArchiveMeta = (tx: Transaction) => {
    updateTransaction({
      ...tx,
      archive: {
        ...tx.archive,
        folderNumber: folderDraft.trim(),
        notes: notesDraft.trim(),
        driveUrl: driveDraft.trim(),
      },
    });
    setEditingTxId(null);
    notify('Catatan arsip fisik berhasil disimpan.', 'success');
  };

  const handleUploadExtraScan = async (
    tx: Transaction,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, {
        maxWidth: 1024,
        quality: 0.78,
      });
      updateTransaction({
        ...tx,
        archive: {
          ...tx.archive,
          extraScans: [
            ...tx.archive.extraScans,
            {
              id: `scan-${Date.now()}`,
              name: file.name,
              dataUrl,
              uploadedAt: new Date().toISOString().slice(0, 10),
            },
          ],
        },
      });
      notify('Scan bukti tambahan dikompresi & disimpan ke arsip.', 'success');
    } catch {
      notify('Gagal memproses file scan. Gunakan gambar JPG/PNG.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const removeScan = async (tx: Transaction, scanId: string) => {
    const ok = await confirm({
      title: 'Hapus Lampiran Scan?',
      message: 'File scan tambahan ini akan dihapus dari arsip transaksi.',
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return;
    updateTransaction({
      ...tx,
      archive: {
        ...tx.archive,
        extraScans: tx.archive.extraScans.filter((s) => s.id !== scanId),
      },
    });
    notify('Lampiran scan dihapus.', 'info');
  };

  const totalBrutoPeriod = periodTxs.reduce(
    (s, tx) => s + getTransactionFinancials(tx).bruto,
    0
  );
  const totalTaxPeriod = periodTxs.reduce(
    (s, tx) => s + getTransactionFinancials(tx).totalTax,
    0
  );

  return (
    <div className="space-y-6">
      {/* Header & Recap Period Action Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Arsip Digital BOSP & Rekapitulasi TA {activeYear}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Hierarki berkas Tahun Anggaran → Tahap → Bulan → Kegiatan, lengkap dengan ekspor Excel/CSV & cetak SPTJM.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={periodType}
              onChange={(e) =>
                setPeriodType(e.target.value as 'year' | 'tahap1' | 'tahap2' | 'month')
              }
              aria-label="Pilih periode rekap"
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
            >
              <option value="tahap1">Tahap 1 (Jan–Jun)</option>
              <option value="tahap2">Tahap 2 (Jul–Des)</option>
              <option value="month">Per Bulan</option>
              <option value="year">Setahun Penuh</option>
            </select>
            {periodType === 'month' && (
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                aria-label="Pilih bulan rekap"
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
              >
                {BULAN_INDO.map((b, i) => (
                  <option key={b} value={i}>
                    {b}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-4 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-6 text-sm tabular-nums">
            <div>
              <div className="text-xs text-slate-500">Periode Terpilih</div>
              <div className="font-semibold text-slate-900">
                {periodLabel} · {periodTxs.length} transaksi
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Total Realisasi Bruto</div>
              <div className="font-bold text-[#065F46]">{formatRupiah(totalBrutoPeriod)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Total Pajak</div>
              <div className="font-semibold text-slate-800">{formatRupiah(totalTaxPeriod)}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                exportTransactionsToExcel(
                  periodTxs,
                  `Rekap-SPJ-BOSP-SMPIA6-${activeYear}-${periodType}.xlsx`
                );
                notify('Berkas Excel (.xlsx) berhasil diunduh.', 'success');
              }}
              disabled={periodTxs.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-slate-700"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#065F46]" />
              Ekspor Excel
            </button>
            <button
              type="button"
              onClick={() => {
                exportTransactionsToCsv(
                  periodTxs,
                  `Rekap-SPJ-BOSP-SMPIA6-${activeYear}-${periodType}.csv`
                );
                notify('Berkas CSV berhasil diunduh.', 'success');
              }}
              disabled={periodTxs.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-slate-700"
            >
              <Download className="w-4 h-4 text-slate-600" />
              Ekspor CSV
            </button>
            <button
              type="button"
              onClick={() => onOpenSptjm(periodTxs, periodLabel, activeYear)}
              disabled={periodTxs.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] disabled:opacity-40 text-white text-xs font-semibold"
            >
              <Printer className="w-4 h-4" />
              Cetak Rekap & SPTJM Periode
            </button>
          </div>
        </div>
      </div>

      {/* Hierarchical Archive Explorer */}
      {grouped.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
          Belum ada arsip transaksi untuk Tahun Anggaran {activeYear}.
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map(([tahap, monthsMap]) => (
            <section key={tahap} className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <FolderOpen className="w-4 h-4 text-[#C8A045]" />
                <span>
                  TA {activeYear} · Tahap {tahap} ({tahap === 1 ? 'Januari–Juni' : 'Juli–Desember'})
                </span>
              </div>

              {Array.from(monthsMap.entries())
                .sort((a, b) => a[0] - b[0])
                .map(([monthIdx, txs]) => (
                  <div
                    key={monthIdx}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                  >
                    <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-800">
                      <span>{BULAN_INDO[monthIdx]} {activeYear}</span>
                      <span className="tabular-nums text-slate-600">
                        {txs.length} kegiatan ·{' '}
                        {formatRupiah(
                          txs.reduce((s, t) => s + getTransactionFinancials(t).bruto, 0)
                        )}
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {txs.map((tx) => {
                        const fin = getTransactionFinancials(tx);
                        const isEditing = editingTxId === tx.id;
                        return (
                          <div key={tx.id} className="p-5 space-y-3">
                            <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <div className="text-xs text-slate-500 tabular-nums">
                                  {tx.receiptNumber} · {formatTanggalIndo(tx.date)} ·{' '}
                                  <span className="font-semibold text-slate-700">
                                    {STATUS_LABELS[tx.status]}
                                  </span>
                                </div>
                                <div className="text-sm font-semibold text-slate-900 mt-0.5">
                                  {tx.activityName}
                                </div>
                                <div className="text-xs text-slate-600 mt-1">
                                  Ordner Fisik:{' '}
                                  <strong className="text-slate-800">
                                    {tx.archive.folderNumber || 'Belum dicatat'}
                                  </strong>
                                  {tx.archive.notes ? ` · ${tx.archive.notes}` : ''}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <span className="text-sm font-bold text-slate-900 tabular-nums mr-2">
                                  {formatRupiah(fin.bruto)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    isEditing ? setEditingTxId(null) : startEditArchive(tx)
                                  }
                                  className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                                >
                                  {isEditing ? 'Tutup' : 'Catatan Arsip'}
                                </button>
                                <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
                                  <Upload className="w-3.5 h-3.5 text-[#065F46]" />
                                  Unggah Scan
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => handleUploadExtraScan(tx, e)}
                                    className="hidden"
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => onOpenPrintBundle(tx)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-[#065F46] text-slate-800 hover:text-white text-xs font-semibold transition-colors"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  Cetak SPJ
                                </button>
                              </div>
                            </div>

                            {isEditing && (
                              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                      Nomor Map / Ordner Fisik
                                    </label>
                                    <input
                                      type="text"
                                      value={folderDraft}
                                      onChange={(e) => setFolderDraft(e.target.value)}
                                      placeholder="ORD-01/THP1/2027"
                                      className="w-full px-3 py-1.5 rounded border border-slate-300 bg-white text-xs"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                      Tautan Google Drive Cadangan (PDF besar)
                                    </label>
                                    <input
                                      type="url"
                                      value={driveDraft}
                                      onChange={(e) => setDriveDraft(e.target.value)}
                                      placeholder="https://drive.google.com/..."
                                      className="w-full px-3 py-1.5 rounded border border-slate-300 bg-white text-xs"
                                    />
                                  </div>
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Catatan Penyimpanan Arsip
                                  </label>
                                  <input
                                    type="text"
                                    value={notesDraft}
                                    onChange={(e) => setNotesDraft(e.target.value)}
                                    placeholder="Contoh: Lemari Arsip BOSP Rak 2..."
                                    className="w-full px-3 py-1.5 rounded border border-slate-300 bg-white text-xs"
                                  />
                                </div>
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => saveArchiveMeta(tx)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold"
                                  >
                                    <Save className="w-3.5 h-3.5" />
                                    Simpan Catatan
                                  </button>
                                </div>
                              </div>
                            )}

                            {(tx.archive.driveUrl || tx.archive.extraScans.length > 0) && (
                              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                                {tx.archive.driveUrl && (
                                  <a
                                    href={tx.archive.driveUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[#065F46] font-semibold hover:underline"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    Buka Tautan Google Drive
                                  </a>
                                )}
                                {tx.archive.extraScans.map((sc) => (
                                  <div
                                    key={sc.id}
                                    className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50"
                                  >
                                    <span className="truncate max-w-[160px]">{sc.name}</span>
                                    <button
                                      type="button"
                                      onClick={() => removeScan(tx, sc.id)}
                                      className="text-slate-400 hover:text-rose-600"
                                      aria-label={`Hapus scan ${sc.name}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
