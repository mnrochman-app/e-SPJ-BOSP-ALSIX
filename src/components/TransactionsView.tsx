import { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Upload,
  Edit3,
  Copy,
  Printer,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  Lock,
  Send,
  X,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Transaction, TransactionStatus } from '../types/spj';
import {
  BULAN_INDO,
  STATUS_LABELS,
  calculateCompleteness,
  computeNextReceiptNumber,
  formatRupiah,
  formatTanggalIndo,
  generateValidationCode,
  getMonthIndexFromDate,
  getTransactionFinancials,
} from '../utils/spjLogic';
import { QrCodeImg } from './ui/QrCodeImg';

interface TransactionsViewProps {
  onNew: () => void;
  onEdit: (tx: Transaction) => void;
  onOpenPrint: (tx: Transaction) => void;
  onOpenImport: () => void;
  initialReviewTx?: Transaction | null;
  onClearInitialReview?: () => void;
}

export function TransactionsView({
  onNew,
  onEdit,
  onOpenPrint,
  onOpenImport,
  initialReviewTx,
  onClearInitialReview,
}: TransactionsViewProps) {
  const {
    db,
    activeYear,
    session,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    notify,
    confirm,
  } = useApp();

  const [search, setSearch] = useState('');
  const [filterMonth, setFilterMonth] = useState('all');
  const [filterTahap, setFilterTahap] = useState('all');
  const [filterSource, setFilterSource] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [verifyTx, setVerifyTx] = useState<Transaction | null>(initialReviewTx || null);
  const [revisionNote, setRevisionNote] = useState(initialReviewTx?.revisionNote || '');

  const currentVerify = verifyTx
    ? db.transactions.find((t) => t.id === verifyTx.id) || verifyTx
    : null;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.transactions
      .filter((tx) => tx.fiscalYear === activeYear)
      .filter((tx) => {
        if (filterMonth !== 'all' && getMonthIndexFromDate(tx.date) !== Number(filterMonth)) {
          return false;
        }
        if (filterTahap !== 'all' && String(tx.tahap) !== filterTahap) return false;
        if (filterSource !== 'all' && tx.fundingSource !== filterSource) return false;
        if (filterCategory !== 'all' && tx.category !== filterCategory) return false;
        if (filterStatus !== 'all' && tx.status !== filterStatus) return false;
        if (q) {
          const hay = `${tx.receiptNumber} ${tx.activityName} ${tx.vendorName} ${tx.accountCode}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [
    db.transactions,
    activeYear,
    search,
    filterMonth,
    filterTahap,
    filterSource,
    filterCategory,
    filterStatus,
  ]);

  const handleDuplicate = (tx: Transaction) => {
    const copy: Transaction = {
      ...structuredClone(tx),
      id: `tx-${Date.now()}`,
      receiptNumber: computeNextReceiptNumber(
        db.settings.numberingPattern,
        db.transactions,
        tx.date,
        tx.tahap,
        db.settings.nextSequence
      ),
      status: 'draft',
      approvedAt: undefined,
      approvedBy: undefined,
      validationCode: undefined,
      revisionNote: undefined,
      logs: [
        {
          id: `lg-${Date.now()}`,
          at: new Date().toISOString(),
          byRole: session?.role || 'bendahara',
          byName: session?.displayName || 'Bendahara BOSP',
          action: 'dibuat',
          note: `Diduplikasi dari ${tx.receiptNumber}.`,
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    addTransaction(copy);
    notify(`Transaksi berhasil diduplikasi sebagai Draft (${copy.receiptNumber}).`, 'success');
  };

  const handleDelete = async (tx: Transaction) => {
    const ok = await confirm({
      title: 'Hapus Transaksi SPJ?',
      message: `Transaksi "${tx.activityName}" (${tx.receiptNumber}) akan dihapus dari penyimpanan lokal perangkat ini.`,
      confirmLabel: 'Ya, Hapus',
      danger: true,
    });
    if (!ok) return;
    deleteTransaction(tx.id);
    notify('Transaksi telah dihapus.', 'info');
  };

  const closeVerifyModal = () => {
    setVerifyTx(null);
    setRevisionNote('');
    onClearInitialReview?.();
  };

  const changeStatus = (
    tx: Transaction,
    nextStatus: TransactionStatus,
    note?: string
  ) => {
    const now = new Date().toISOString();
    const isApprove = nextStatus === 'disetujui';
    const nextTx: Transaction = {
      ...tx,
      status: nextStatus,
      revisionNote: nextStatus === 'revisi' ? note?.trim() || 'Mohon lengkapi berkas SPJ.' : undefined,
      approvedAt: isApprove ? now : undefined,
      approvedBy: isApprove
        ? db.settings.school.signatories.kepsek.name
        : undefined,
      validationCode: isApprove ? tx.validationCode || generateValidationCode(tx) : undefined,
      logs: [
        ...tx.logs,
        {
          id: `lg-${Date.now()}`,
          at: now,
          byRole: session?.role || 'bendahara',
          byName: session?.displayName || 'Pengguna Lokal',
          action:
            nextStatus === 'menunggu'
              ? 'diajukan'
              : nextStatus === 'revisi'
                ? 'revisi'
                : nextStatus === 'disetujui'
                  ? 'disetujui'
                  : 'dibuka',
          note,
        },
      ],
    };
    updateTransaction(nextTx);

    if (nextStatus === 'menunggu') {
      notify('Transaksi diajukan ke Kepala Sekolah.', 'success');
    } else if (nextStatus === 'revisi') {
      notify('Catatan revisi dikirim ke Bendahara BOSP.', 'info');
    } else if (nextStatus === 'disetujui') {
      notify('Transaksi disetujui, dikunci, & kode QR validasi aktif.', 'success');
    } else {
      notify('Status transaksi dikembalikan ke Draft.', 'info');
    }
    closeVerifyModal();
  };

  const statusMeta = (status: TransactionStatus) => {
    switch (status) {
      case 'disetujui':
        return { cls: 'text-[#065F46]', icon: CheckCircle2 };
      case 'menunggu':
        return { cls: 'text-sky-700', icon: Clock };
      case 'revisi':
        return { cls: 'text-amber-700', icon: AlertCircle };
      default:
        return { cls: 'text-slate-600', icon: Edit3 };
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Daftar Transaksi SPJ · TA {activeYear}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Menampilkan {filtered.length} transaksi sesuai filter aktif
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap"
          >
            <Upload className="w-4 h-4 text-[#065F46]" />
            Impor ARKAS / JSON
          </button>
          <button
            type="button"
            onClick={onNew}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Transaksi
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor bukti, nama kegiatan, rekanan, atau kode rekening..."
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#065F46]/20 focus:border-[#065F46]"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            aria-label="Filter Bulan"
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
          >
            <option value="all">Semua Bulan</option>
            {BULAN_INDO.map((m, idx) => (
              <option key={m} value={idx}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={filterTahap}
            onChange={(e) => setFilterTahap(e.target.value)}
            aria-label="Filter Tahap"
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
          >
            <option value="all">Semua Tahap</option>
            <option value="1">Tahap 1</option>
            <option value="2">Tahap 2</option>
          </select>

          <select
            value={filterSource}
            onChange={(e) => setFilterSource(e.target.value)}
            aria-label="Filter Sumber Dana"
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
          >
            <option value="all">Semua Sumber Dana</option>
            <option value="BOSP Reguler">BOSP Reguler</option>
            <option value="BOSP Kinerja">BOSP Kinerja</option>
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            aria-label="Filter Jenis Belanja"
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
          >
            <option value="all">Semua Jenis Belanja</option>
            <option value="Belanja Pegawai">Belanja Pegawai</option>
            <option value="Belanja Barang & Jasa">Belanja Barang & Jasa</option>
            <option value="Belanja Modal">Belanja Modal</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            aria-label="Filter Status"
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
          >
            <option value="all">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="menunggu">Menunggu Verifikasi</option>
            <option value="revisi">Perlu Revisi</option>
            <option value="disetujui">Disetujui & Terkunci</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-800">
              Tidak ada transaksi yang sesuai filter
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Tambahkan transaksi baru atau impor data dari ARKAS / SIM-BOSP ALSIX.
            </p>
            <button
              type="button"
              onClick={onNew}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              Tambah Transaksi Pertama
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="text-left px-3 py-3 font-semibold">No. Bukti & Tanggal</th>
                  <th className="text-left px-3 py-3 font-semibold">Kegiatan & Penyedia</th>
                  <th className="text-left px-2.5 py-3 font-semibold">Kategori</th>
                  <th className="text-right px-3 py-3 font-semibold">Bruto / Netto</th>
                  <th className="text-left px-2.5 py-3 font-semibold w-28">Berkas</th>
                  <th className="text-left px-2.5 py-3 font-semibold">Status</th>
                  <th className="text-right px-3 py-3 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tx) => {
                  const fin = getTransactionFinancials(tx);
                  const comp = calculateCompleteness(tx);
                  const st = statusMeta(tx.status);
                  const StIcon = st.icon;
                  const locked = tx.status === 'disetujui';
                  const shortStatus: Record<TransactionStatus, string> = {
                    draft: 'Draft',
                    menunggu: 'Menunggu',
                    revisi: 'Revisi',
                    disetujui: 'Disetujui',
                  };
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3 py-3 align-top">
                        <div className="font-semibold text-slate-900 text-xs tabular-nums whitespace-nowrap">
                          {tx.receiptNumber}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 whitespace-nowrap">
                          {formatTanggalIndo(tx.date)} · Thp {tx.tahap}
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top min-w-[190px] max-w-[300px]">
                        <div className="font-semibold text-slate-900 text-[13px] leading-snug">
                          {tx.activityName}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {tx.vendorName} · {tx.fundingSource}
                        </div>
                        {tx.status === 'revisi' && tx.revisionNote && (
                          <div className="text-[11px] text-amber-800 mt-1 line-clamp-2">
                            Catatan: {tx.revisionNote}
                          </div>
                        )}
                      </td>
                      <td className="px-2.5 py-3 align-top whitespace-nowrap">
                        <div className="text-xs font-medium text-slate-800">{tx.category}</div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                          {tx.accountCode}
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top text-right whitespace-nowrap tabular-nums">
                        <div className="font-bold text-slate-900 text-xs">
                          {formatRupiah(fin.bruto)}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Netto {formatRupiah(fin.netto)}
                        </div>
                      </td>
                      <td className="px-2.5 py-3 align-top">
                        <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1 tabular-nums">
                          <span>
                            {comp.done}/{comp.total}
                          </span>
                          <span className="font-semibold">{comp.percent}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${comp.percent}%`,
                              backgroundColor:
                                comp.percent >= 90
                                  ? '#065F46'
                                  : comp.percent >= 60
                                    ? '#C8A045'
                                    : '#94A3B8',
                            }}
                          />
                        </div>
                      </td>
                      <td className="px-2.5 py-3 align-top whitespace-nowrap">
                        <span
                          title={STATUS_LABELS[tx.status]}
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${st.cls}`}
                        >
                          <StIcon className="w-3.5 h-3.5 shrink-0" />
                          {shortStatus[tx.status]}
                        </span>
                      </td>
                      <td className="px-3 py-3 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenPrint(tx)}
                            className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:text-[#065F46] hover:border-[#065F46]"
                            title="Pratinjau & Cetak Bundel SPJ"
                            aria-label={`Cetak SPJ ${tx.receiptNumber}`}
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setVerifyTx(tx);
                              setRevisionNote(tx.revisionNote || '');
                            }}
                            className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:text-[#065F46] hover:border-[#065F46]"
                            title="Ubah Status / Verifikasi"
                            aria-label={`Verifikasi ${tx.receiptNumber}`}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (locked && session?.role !== 'kepsek') {
                                notify(
                                  'Transaksi sudah disetujui & terkunci. Minta Kepala Sekolah membuka kunci untuk mengedit.',
                                  'info'
                                );
                                return;
                              }
                              onEdit(tx);
                            }}
                            className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                            title={locked ? 'Terkunci' : 'Edit'}
                            aria-label={`Edit ${tx.receiptNumber}`}
                          >
                            {locked ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <Edit3 className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicate(tx)}
                            className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                            title="Duplikasi"
                            aria-label={`Duplikasi ${tx.receiptNumber}`}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(tx)}
                            className="p-1.5 rounded-md border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                            title="Hapus"
                            aria-label={`Hapus ${tx.receiptNumber}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Verification / Status Modal */}
      {currentVerify && (
        <div
          className="no-print fixed inset-0 z-[95] bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="verify-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 id="verify-modal-title" className="text-base font-bold text-slate-900">
                  Alur Verifikasi Transaksi
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {currentVerify.receiptNumber} · Status: {STATUS_LABELS[currentVerify.status]}
                </p>
              </div>
              <button
                type="button"
                onClick={closeVerifyModal}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Tutup verifikasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-sm font-semibold text-slate-900">
                  {currentVerify.activityName}
                </div>
                <div className="text-xs text-slate-600 mt-1 tabular-nums">
                  Bruto: {formatRupiah(getTransactionFinancials(currentVerify).bruto)} · Netto:{' '}
                  {formatRupiah(getTransactionFinancials(currentVerify).netto)}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Kelengkapan: {calculateCompleteness(currentVerify).percent}% (
                  {calculateCompleteness(currentVerify).missing.length === 0
                    ? 'Lengkap'
                    : `Kurang: ${calculateCompleteness(currentVerify).missing.join(', ')}`}
                  )
                </div>
              </div>

              {currentVerify.status === 'disetujui' && currentVerify.validationCode && (
                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 flex items-center gap-4">
                  <QrCodeImg
                    value={JSON.stringify({
                      sekolah: db.settings.school.name,
                      noBukti: currentVerify.receiptNumber,
                      kode: currentVerify.validationCode,
                      status: 'Disetujui',
                    })}
                    size={76}
                  />
                  <div className="text-xs space-y-1">
                    <div className="font-bold text-[#065F46]">
                      Dokumen Disetujui & Terkunci
                    </div>
                    <div className="text-slate-700">
                      Oleh: {currentVerify.approvedBy || db.settings.school.signatories.kepsek.name}
                    </div>
                    <div className="font-mono text-slate-600">
                      Kode: {currentVerify.validationCode}
                    </div>
                  </div>
                </div>
              )}

              {session?.role === 'kepsek' && currentVerify.status !== 'disetujui' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Catatan Verifikasi / Revisi Kepala Sekolah
                  </label>
                  <textarea
                    rows={3}
                    value={revisionNote}
                    onChange={(e) => setRevisionNote(e.target.value)}
                    placeholder="Isi catatan apabila berkas perlu diperbaiki sebelum disetujui..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              )}

              {/* Action buttons according to role */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    closeVerifyModal();
                    onOpenPrint(currentVerify);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Pratinjau Dokumen
                </button>

                {(currentVerify.status === 'draft' || currentVerify.status === 'revisi') && (
                  <button
                    type="button"
                    onClick={() => changeStatus(currentVerify, 'menunggu')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Ajukan ke Kepala Sekolah
                  </button>
                )}

                {session?.role === 'kepsek' && currentVerify.status !== 'disetujui' && (
                  <>
                    <button
                      type="button"
                      onClick={() => changeStatus(currentVerify, 'revisi', revisionNote)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold"
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                      Minta Revisi
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        changeStatus(
                          currentVerify,
                          'disetujui',
                          revisionNote || 'Disetujui oleh Kepala Sekolah.'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Setujui & Kunci (QR)
                    </button>
                  </>
                )}

                {session?.role === 'kepsek' && currentVerify.status === 'disetujui' && (
                  <button
                    type="button"
                    onClick={() =>
                      changeStatus(
                        currentVerify,
                        'draft',
                        'Kunci dibuka oleh Kepala Sekolah untuk perbaikan.'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Buka Kunci ke Draft
                  </button>
                )}
              </div>

              {/* Log History */}
              {currentVerify.logs.length > 0 && (
                <div className="pt-3 border-t border-slate-200">
                  <h4 className="text-xs font-semibold text-slate-700 mb-2">
                    Riwayat Verifikasi
                  </h4>
                  <div className="space-y-2 max-h-36 overflow-y-auto text-xs">
                    {currentVerify.logs
                      .slice()
                      .reverse()
                      .map((lg) => (
                        <div key={lg.id} className="flex justify-between gap-3 text-slate-600">
                          <div>
                            <span className="font-semibold text-slate-800">{lg.byName}</span>{' '}
                            <span className="text-slate-500">({lg.action})</span>
                            {lg.note && <div className="text-slate-500">{lg.note}</div>}
                          </div>
                          <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                            {new Date(lg.at).toLocaleDateString('id-ID')}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
