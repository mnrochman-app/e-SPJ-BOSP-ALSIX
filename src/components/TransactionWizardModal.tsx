import React, { useMemo, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Save,
  Upload,
  Image as ImageIcon,
  Check,
  Send,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type {
  DocPhoto,
  FundingSource,
  HonorItem,
  SpendingCategory,
  SppdItem,
  Transaction,
  TransactionItem,
  TransactionMode,
} from '../types/spj';
import {
  SNP_STANDARDS,
  calculateTaxBreakdown,
  calculateTransactionBruto,
  computeNextReceiptNumber,
  formatRupiah,
  formatTanggalIndo,
  generateDocNumber,
  terbilang,
} from '../utils/spjLogic';
import { compressImageFile } from '../utils/storage';

interface TransactionWizardModalProps {
  initialTx?: Transaction | null;
  onClose: () => void;
  onSaved: (tx: Transaction) => void;
}

const STEPS = [
  { num: 1, title: 'Info Umum & Sumber Dana' },
  { num: 2, title: 'Rincian Item' },
  { num: 3, title: 'Pajak & Pelunasan' },
  { num: 4, title: 'Kelengkapan & Foto' },
];

export function TransactionWizardModal({
  initialTx,
  onClose,
  onSaved,
}: TransactionWizardModalProps) {
  const { db, activeYear, session, notify } = useApp();
  const isEditing = Boolean(initialTx);

  const todayStr = `${activeYear}-02-15`;
  const defaultNo = computeNextReceiptNumber(
    db.settings.numberingPattern,
    db.transactions,
    todayStr,
    1,
    db.settings.nextSequence
  );

  const [step, setStep] = useState(1);
  const [watermarkEnabled, setWatermarkEnabled] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [form, setForm] = useState<Transaction>(() => {
    if (initialTx) {
      return structuredClone(initialTx);
    }
    return {
      id: `tx-${Date.now()}`,
      fiscalYear: activeYear,
      tahap: 1,
      fundingSource: 'BOSP Reguler',
      category: 'Belanja Barang & Jasa',
      mode: 'barang_jasa',
      accountCode: '5.1.02.01.01.0024',
      receiptNumber: defaultNo,
      orderNumber: generateDocNumber('{NO}/SP-BOSP/SMPIA6/{BLN_ROMAWI}/{TAHUN}', db.settings.nextSequence, todayStr, 1),
      bastNumber: generateDocNumber('{NO}/BAST-BOSP/SMPIA6/{BLN_ROMAWI}/{TAHUN}', db.settings.nextSequence, todayStr, 1),
      sppdNumber: generateDocNumber('{NO}/ST-SPPD/SMPIA6/{BLN_ROMAWI}/{TAHUN}', db.settings.nextSequence, todayStr, 1),
      date: todayStr,
      paidStatus: 'Lunas',
      paidDate: todayStr,
      activityName: '',
      snpStandard: SNP_STANDARDS[2],
      vendorId: '',
      vendorName: '',
      vendorAddress: '',
      vendorNpwp: '',
      vendorBank: '',
      vendorOwner: '',
      procurementType: 'Barang',
      description: '',
      items: [
        {
          id: `it-${Date.now()}`,
          name: '',
          qty: 1,
          unit: 'Paket',
          unitPrice: 0,
        },
      ],
      honorItems: [
        {
          id: `hn-${Date.now()}`,
          recipientName: '',
          roleTitle: 'Narasumber',
          volume: 1,
          unitLabel: 'Jam',
          rate: 300000,
          pphPercent: db.settings.defaultTaxRates.pph21Percent,
        },
      ],
      sppdItems: [
        {
          id: `sp-${Date.now()}`,
          personName: '',
          position: '',
          destination: 'Dinas Pendidikan Kota Bekasi',
          startDate: todayStr,
          endDate: todayStr,
          purpose: '',
          transportCost: 150000,
          dailyAllowance: 200000,
          lodgingCost: 0,
        },
      ],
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
        folderNumber: `ORD-01/THP1/${activeYear}`,
        notes: '',
        driveUrl: '',
        extraScans: [],
      },
      logs: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });

  const bruto = useMemo(() => calculateTransactionBruto(form), [form]);
  const taxBreakdown = useMemo(
    () => calculateTaxBreakdown(bruto, form.taxes, form.honorItems, form.mode),
    [bruto, form.taxes, form.honorItems, form.mode]
  );

  const handleVendorPick = (vendorId: string) => {
    const found = db.vendors.find((v) => v.id === vendorId);
    if (!found) {
      setForm((prev) => ({ ...prev, vendorId: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      vendorId: found.id,
      vendorName: found.name,
      vendorAddress: found.address,
      vendorNpwp: found.npwp,
      vendorBank: `${found.bankName} · ${found.bankAccount}`,
      vendorOwner: found.ownerName,
    }));
  };

  const handleModeChange = (mode: TransactionMode) => {
    setForm((prev) => ({
      ...prev,
      mode,
      category:
        mode === 'honorarium'
          ? 'Belanja Pegawai'
          : prev.category === 'Belanja Pegawai'
            ? 'Belanja Barang & Jasa'
            : prev.category,
      procurementType: mode === 'barang_jasa' ? prev.procurementType : 'Jasa',
      taxes: {
        ...prev.taxes,
        pph21Enabled: mode === 'honorarium' ? true : prev.taxes.pph21Enabled,
        ppnEnabled: mode === 'honorarium' || mode === 'sppd' ? false : prev.taxes.ppnEnabled,
      },
    }));
  };

  const regenerateNumber = () => {
    const nextNo = computeNextReceiptNumber(
      db.settings.numberingPattern,
      db.transactions,
      form.date,
      form.tahap,
      db.settings.nextSequence
    );
    setForm((prev) => ({ ...prev, receiptNumber: nextNo }));
    notify('Nomor bukti diperbarui sesuai pola penomoran.', 'info');
  };

  // Barang/Jasa helpers
  const updateItem = (id: string, patch: Partial<TransactionItem>) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  };

  // Honor helpers
  const updateHonor = (id: string, patch: Partial<HonorItem>) => {
    setForm((prev) => ({
      ...prev,
      honorItems: prev.honorItems.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  };

  const applyGtkToHonor = (id: string, gtkId: string) => {
    const member = db.gtkMembers.find((g) => g.id === gtkId);
    if (!member) return;
    updateHonor(id, {
      recipientName: member.name,
      roleTitle: member.roleTitle,
    });
  };

  // SPPD helpers
  const updateSppd = (id: string, patch: Partial<SppdItem>) => {
    setForm((prev) => ({
      ...prev,
      sppdItems: prev.sppdItems.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  };

  const applyGtkToSppd = (id: string, gtkId: string) => {
    const member = db.gtkMembers.find((g) => g.id === gtkId);
    if (!member) return;
    updateSppd(id, {
      personName: member.name,
      position: member.roleTitle,
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remaining = 4 - form.photos.length;
    if (remaining <= 0) {
      notify('Maksimal 4 foto dokumentasi per transaksi.', 'error');
      return;
    }

    setUploadingPhoto(true);
    try {
      const selected = files.slice(0, remaining);
      const uploaded: DocPhoto[] = [];
      for (const file of selected) {
        const dataUrl = await compressImageFile(file, {
          maxWidth: 1024,
          quality: 0.78,
          watermarkDate: watermarkEnabled ? formatTanggalIndo(form.date) : undefined,
        });
        uploaded.push({
          id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          dataUrl,
          caption: file.name.replace(/\.[^/.]+$/, ''),
          takenAt: form.date,
          watermarked: watermarkEnabled,
        });
      }
      setForm((prev) => ({
        ...prev,
        photos: [...prev.photos, ...uploaded],
        checklist: { ...prev.checklist, dokumentasiFoto: true },
      }));
      notify(`${uploaded.length} foto dikompresi & berhasil ditambahkan.`, 'success');
    } catch {
      notify('Gagal memproses file foto. Pastikan berformat JPG/PNG/WebP.', 'error');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const validateStep = (s: number): boolean => {
    if (s === 1) {
      if (!form.activityName.trim()) {
        notify('Nama kegiatan wajib diisi.', 'error');
        return false;
      }
      if (!form.receiptNumber.trim()) {
        notify('Nomor bukti wajib diisi.', 'error');
        return false;
      }
      if (!form.date) {
        notify('Tanggal transaksi wajib diisi.', 'error');
        return false;
      }
    }
    if (s === 2) {
      if (form.mode === 'barang_jasa' && form.items.length === 0) {
        notify('Tambahkan minimal satu item barang/jasa.', 'error');
        return false;
      }
      if (form.mode === 'honorarium' && form.honorItems.length === 0) {
        notify('Tambahkan minimal satu penerima honorarium.', 'error');
        return false;
      }
      if (form.mode === 'sppd' && form.sppdItems.length === 0) {
        notify('Tambahkan minimal satu pelaksana SPPD.', 'error');
        return false;
      }
    }
    return true;
  };

  const handleSave = (submitForApproval = false) => {
    if (!validateStep(1) || !validateStep(2)) return;

    const now = new Date().toISOString();
    const logEntry = {
      id: `lg-${Date.now()}`,
      at: now,
      byRole: session?.role || 'bendahara',
      byName: session?.displayName || db.settings.school.signatories.bendahara.name,
      action: (submitForApproval ? 'diajukan' : isEditing ? 'dibuka' : 'dibuat') as
        | 'dibuat'
        | 'diajukan'
        | 'dibuka',
      note: submitForApproval
        ? 'Transaksi diajukan untuk verifikasi Kepala Sekolah.'
        : isEditing
          ? 'Data transaksi diperbarui.'
          : 'Transaksi baru ditambahkan.',
    };

    const nextTx: Transaction = {
      ...form,
      vendorName:
        form.vendorName.trim() ||
        (form.mode === 'honorarium'
          ? 'Daftar Penerima Honorarium'
          : form.mode === 'sppd'
            ? 'Pelaksana Perjalanan Dinas'
            : 'Penyedia Lokal'),
      status: submitForApproval ? 'menunggu' : form.status === 'disetujui' ? 'disetujui' : form.status,
      logs: [...form.logs, logEntry],
      updatedAt: now,
    };

    onSaved(nextTx);
  };

  return (
    <div
      className="no-print fixed inset-0 z-[90] bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wizard-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 id="wizard-modal-title" className="text-lg font-bold text-slate-900">
              {isEditing ? 'Edit Transaksi SPJ' : 'Tambah Transaksi SPJ Baru'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Langkah {step} dari 4 · {STEPS[step - 1].title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Tutup form transaksi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 grid grid-cols-4 gap-2 shrink-0">
          {STEPS.map((st) => {
            const active = st.num === step;
            const done = st.num < step;
            return (
              <button
                key={st.num}
                type="button"
                onClick={() => setStep(st.num)}
                className={`flex items-center gap-2 text-left px-2.5 py-2 rounded-lg border text-xs transition-colors ${
                  active
                    ? 'bg-white border-[#065F46] text-[#065F46] font-semibold'
                    : done
                      ? 'bg-emerald-50/70 border-emerald-200 text-[#065F46] font-medium'
                      : 'bg-transparent border-transparent text-slate-500 hover:bg-white'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                    active
                      ? 'bg-[#065F46] text-white'
                      : done
                        ? 'bg-[#065F46]/15 text-[#065F46]'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {done ? <Check className="w-3 h-3" /> : st.num}
                </span>
                <span className="truncate hidden sm:inline">{st.title}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tahun Anggaran
                  </label>
                  <select
                    value={form.fiscalYear}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, fiscalYear: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {db.settings.availableYears.map((y) => (
                      <option key={y} value={y}>
                        TA {y}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tahap Penyaluran
                  </label>
                  <select
                    value={form.tahap}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, tahap: Number(e.target.value) as 1 | 2 }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value={1}>Tahap 1 (Jan–Jun)</option>
                    <option value={2}>Tahap 2 (Jul–Des)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sumber Dana
                  </label>
                  <select
                    value={form.fundingSource}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        fundingSource: e.target.value as FundingSource,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="BOSP Reguler">BOSP Reguler</option>
                    <option value="BOSP Kinerja">BOSP Kinerja</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori Belanja
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        category: e.target.value as SpendingCategory,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="Belanja Barang & Jasa">Belanja Barang & Jasa</option>
                    <option value="Belanja Modal">Belanja Modal</option>
                    <option value="Belanja Pegawai">Belanja Pegawai</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kode Rekening
                  </label>
                  <input
                    type="text"
                    value={form.accountCode}
                    onChange={(e) => setForm((prev) => ({ ...prev, accountCode: e.target.value }))}
                    placeholder="5.1.02.01.01.0024"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor Bukti Kuitansi / SPJ *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={form.receiptNumber}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, receiptNumber: e.target.value }))
                      }
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm font-medium tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={regenerateNumber}
                      className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 whitespace-nowrap"
                    >
                      Otomatis
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Transaksi *
                  </label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Kegiatan *
                  </label>
                  <input
                    type="text"
                    value={form.activityName}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, activityName: e.target.value }))
                    }
                    placeholder="Contoh: Pengadaan ATK Semester Genap"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Standar Nasional Pendidikan (8 SNP)
                  </label>
                  <select
                    value={form.snpStandard}
                    onChange={(e) => setForm((prev) => ({ ...prev, snpStandard: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {SNP_STANDARDS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    No. Nota / Surat Pesanan
                  </label>
                  <input
                    type="text"
                    value={form.orderNumber}
                    onChange={(e) => setForm((prev) => ({ ...prev, orderNumber: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    No. BAST
                  </label>
                  <input
                    type="text"
                    value={form.bastNumber}
                    onChange={(e) => setForm((prev) => ({ ...prev, bastNumber: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    No. Surat Tugas / SPPD
                  </label>
                  <input
                    type="text"
                    value={form.sppdNumber}
                    onChange={(e) => setForm((prev) => ({ ...prev, sppdNumber: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Uraian Singkat Pembayaran
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Keterangan singkat yang akan tercantum pada kuitansi dan dokumen SPJ..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    Data Penyedia / Rekanan / Penerima
                  </span>
                  <select
                    value={form.vendorId || ''}
                    onChange={(e) => handleVendorPick(e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
                    aria-label="Pilih dari database rekanan"
                  >
                    <option value="">-- Pilih cepat dari Database Rekanan --</option>
                    {db.vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.ownerName})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={form.vendorName}
                    onChange={(e) => setForm((prev) => ({ ...prev, vendorName: e.target.value }))}
                    placeholder="Nama Toko / Penyedia / Rekanan"
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <input
                    type="text"
                    value={form.vendorOwner}
                    onChange={(e) => setForm((prev) => ({ ...prev, vendorOwner: e.target.value }))}
                    placeholder="Nama Direktur / Pemilik / Penerima"
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <input
                    type="text"
                    value={form.vendorAddress}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, vendorAddress: e.target.value }))
                    }
                    placeholder="Alamat Rekanan"
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <input
                    type="text"
                    value={form.vendorNpwp}
                    onChange={(e) => setForm((prev) => ({ ...prev, vendorNpwp: e.target.value }))}
                    placeholder="NPWP (opsional)"
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <input
                    type="text"
                    value={form.vendorBank}
                    onChange={(e) => setForm((prev) => ({ ...prev, vendorBank: e.target.value }))}
                    placeholder="Bank & Nomor Rekening (opsional)"
                    className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
                  {[
                    { id: 'barang_jasa' as const, label: 'Barang / Jasa' },
                    { id: 'honorarium' as const, label: 'Honorarium' },
                    { id: 'sppd' as const, label: 'Perjalanan Dinas / SPPD' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleModeChange(m.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                        form.mode === m.id
                          ? 'bg-white text-[#065F46] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {form.mode === 'barang_jasa' && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-600 font-medium">Redaksi BAST:</span>
                    <select
                      value={form.procurementType}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          procurementType: e.target.value as 'Barang' | 'Jasa',
                        }))
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
                    >
                      <option value="Barang">Pengadaan Barang</option>
                      <option value="Jasa">Pekerjaan Jasa</option>
                    </select>
                  </div>
                )}
              </div>

              {form.mode === 'barang_jasa' && (
                <div className="space-y-3">
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="text-left px-3 py-2.5 font-semibold">Nama Barang / Jasa</th>
                          <th className="text-right px-2 py-2.5 font-semibold w-20">Qty</th>
                          <th className="text-left px-2 py-2.5 font-semibold w-24">Satuan</th>
                          <th className="text-right px-2 py-2.5 font-semibold w-36">Harga Satuan</th>
                          <th className="text-right px-3 py-2.5 font-semibold w-36">Subtotal</th>
                          <th className="w-10" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {form.items.map((it) => (
                          <tr key={it.id}>
                            <td className="px-2 py-2">
                              <input
                                type="text"
                                value={it.name}
                                onChange={(e) => updateItem(it.id, { name: e.target.value })}
                                placeholder="Uraian barang atau jasa"
                                className="w-full px-2.5 py-1.5 rounded border border-slate-200 text-sm"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="number"
                                min={1}
                                value={it.qty}
                                onChange={(e) =>
                                  updateItem(it.id, { qty: Math.max(0, Number(e.target.value)) })
                                }
                                className="w-full px-2 py-1.5 rounded border border-slate-200 text-sm text-right tabular-nums"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="text"
                                value={it.unit}
                                onChange={(e) => updateItem(it.id, { unit: e.target.value })}
                                placeholder="Rim/Unit"
                                className="w-full px-2 py-1.5 rounded border border-slate-200 text-sm"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="number"
                                min={0}
                                value={it.unitPrice}
                                onChange={(e) =>
                                  updateItem(it.id, {
                                    unitPrice: Math.max(0, Number(e.target.value)),
                                  })
                                }
                                className="w-full px-2 py-1.5 rounded border border-slate-200 text-sm text-right tabular-nums"
                              />
                            </td>
                            <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">
                              {formatRupiah(it.qty * it.unitPrice)}
                            </td>
                            <td className="px-2 py-2 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  setForm((prev) => ({
                                    ...prev,
                                    items: prev.items.filter((x) => x.id !== it.id),
                                  }))
                                }
                                className="p-1.5 text-slate-400 hover:text-rose-600"
                                aria-label="Hapus item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        items: [
                          ...prev.items,
                          {
                            id: `it-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                            name: '',
                            qty: 1,
                            unit: 'Unit',
                            unitPrice: 0,
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Baris Barang/Jasa
                  </button>
                </div>
              )}

              {form.mode === 'honorarium' && (
                <div className="space-y-3">
                  {form.honorItems.map((hn, idx) => {
                    const rowBruto = hn.volume * hn.rate;
                    const rowPph = form.taxes.pph21Enabled
                      ? Math.round((rowBruto * hn.pphPercent) / 100)
                      : 0;
                    return (
                      <div
                        key={hn.id}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-700">
                            Penerima Honor #{idx + 1}
                          </span>
                          <div className="flex items-center gap-2">
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                if (e.target.value) applyGtkToHonor(hn.id, e.target.value);
                                e.target.value = '';
                              }}
                              className="px-2.5 py-1 rounded border border-slate-200 bg-white text-xs"
                              aria-label="Pilih GTK"
                            >
                              <option value="">Isi cepat dari GTK...</option>
                              {db.gtkMembers.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  honorItems: prev.honorItems.filter((x) => x.id !== hn.id),
                                }))
                              }
                              className="p-1 text-slate-400 hover:text-rose-600"
                              aria-label="Hapus penerima"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            value={hn.recipientName}
                            onChange={(e) =>
                              updateHonor(hn.id, { recipientName: e.target.value })
                            }
                            placeholder="Nama Lengkap Penerima"
                            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                          />
                          <input
                            type="text"
                            value={hn.roleTitle}
                            onChange={(e) => updateHonor(hn.id, { roleTitle: e.target.value })}
                            placeholder="Jabatan / Peran"
                            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                          />
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
                          <div>
                            <label className="block text-[11px] text-slate-500 mb-1">Jumlah</label>
                            <input
                              type="number"
                              min={1}
                              value={hn.volume}
                              onChange={(e) =>
                                updateHonor(hn.id, { volume: Math.max(0, Number(e.target.value)) })
                              }
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-sm tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-500 mb-1">Satuan</label>
                            <input
                              type="text"
                              value={hn.unitLabel}
                              onChange={(e) => updateHonor(hn.id, { unitLabel: e.target.value })}
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-500 mb-1">Tarif (Rp)</label>
                            <input
                              type="number"
                              min={0}
                              value={hn.rate}
                              onChange={(e) =>
                                updateHonor(hn.id, { rate: Math.max(0, Number(e.target.value)) })
                              }
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-sm tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-500 mb-1">PPh (%)</label>
                            <input
                              type="number"
                              min={0}
                              step={0.5}
                              value={hn.pphPercent}
                              onChange={(e) =>
                                updateHonor(hn.id, {
                                  pphPercent: Math.max(0, Number(e.target.value)),
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white text-sm tabular-nums"
                            />
                          </div>
                          <div className="text-right">
                            <div className="text-[11px] text-slate-500">Netto Diterima</div>
                            <div className="text-sm font-bold text-[#065F46] tabular-nums">
                              {formatRupiah(rowBruto - rowPph)}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        honorItems: [
                          ...prev.honorItems,
                          {
                            id: `hn-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                            recipientName: '',
                            roleTitle: 'Narasumber / Pelatih',
                            volume: 1,
                            unitLabel: 'Sesi',
                            rate: 250000,
                            pphPercent: db.settings.defaultTaxRates.pph21Percent,
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Penerima Honor
                  </button>
                </div>
              )}

              {form.mode === 'sppd' && (
                <div className="space-y-3">
                  {form.sppdItems.map((sp, idx) => (
                    <div
                      key={sp.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          Pelaksana SPPD #{idx + 1}
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) applyGtkToSppd(sp.id, e.target.value);
                              e.target.value = '';
                            }}
                            className="px-2.5 py-1 rounded border border-slate-200 bg-white text-xs"
                            aria-label="Pilih pelaksana GTK"
                          >
                            <option value="">Isi cepat dari GTK...</option>
                            {db.gtkMembers.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                sppdItems: prev.sppdItems.filter((x) => x.id !== sp.id),
                              }))
                            }
                            className="p-1 text-slate-400 hover:text-rose-600"
                            aria-label="Hapus pelaksana"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={sp.personName}
                          onChange={(e) => updateSppd(sp.id, { personName: e.target.value })}
                          placeholder="Nama Pelaksana"
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                        />
                        <input
                          type="text"
                          value={sp.position}
                          onChange={(e) => updateSppd(sp.id, { position: e.target.value })}
                          placeholder="Jabatan"
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                        />
                        <input
                          type="text"
                          value={sp.destination}
                          onChange={(e) => updateSppd(sp.id, { destination: e.target.value })}
                          placeholder="Tujuan Perjalanan"
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                        />
                        <input
                          type="text"
                          value={sp.purpose}
                          onChange={(e) => updateSppd(sp.id, { purpose: e.target.value })}
                          placeholder="Maksud Perjalanan Tugas"
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                        />
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">Berangkat</label>
                          <input
                            type="date"
                            value={sp.startDate}
                            onChange={(e) => updateSppd(sp.id, { startDate: e.target.value })}
                            className="w-full px-3 py-1.5 rounded border border-slate-300 bg-white text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">Kembali</label>
                          <input
                            type="date"
                            value={sp.endDate}
                            onChange={(e) => updateSppd(sp.id, { endDate: e.target.value })}
                            className="w-full px-3 py-1.5 rounded border border-slate-300 bg-white text-sm"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">Transport (Rp)</label>
                          <input
                            type="number"
                            min={0}
                            value={sp.transportCost}
                            onChange={(e) =>
                              updateSppd(sp.id, {
                                transportCost: Math.max(0, Number(e.target.value)),
                              })
                            }
                            className="w-full px-3 py-1.5 rounded border border-slate-300 bg-white text-sm tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">Uang Harian (Rp)</label>
                          <input
                            type="number"
                            min={0}
                            value={sp.dailyAllowance}
                            onChange={(e) =>
                              updateSppd(sp.id, {
                                dailyAllowance: Math.max(0, Number(e.target.value)),
                              })
                            }
                            className="w-full px-3 py-1.5 rounded border border-slate-300 bg-white text-sm tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">Penginapan (Rp)</label>
                          <input
                            type="number"
                            min={0}
                            value={sp.lodgingCost}
                            onChange={(e) =>
                              updateSppd(sp.id, {
                                lodgingCost: Math.max(0, Number(e.target.value)),
                              })
                            }
                            className="w-full px-3 py-1.5 rounded border border-slate-300 bg-white text-sm tabular-nums"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        sppdItems: [
                          ...prev.sppdItems,
                          {
                            id: `sp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                            personName: '',
                            position: '',
                            destination: 'Kota Bekasi',
                            startDate: form.date,
                            endDate: form.date,
                            purpose: '',
                            transportCost: 150000,
                            dailyAllowance: 200000,
                            lodgingCost: 0,
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Pelaksana SPPD
                  </button>
                </div>
              )}

              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between">
                <span className="text-sm font-medium text-emerald-950">
                  Total Nilai Bruto Rincian
                </span>
                <span className="text-lg font-bold text-[#065F46] tabular-nums">
                  {formatRupiah(bruto)}
                </span>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { key: 'ppn', label: 'PPN (Pajak Pertambahan Nilai)', enabled: 'ppnEnabled' as const, pct: 'ppnPercent' as const, amount: taxBreakdown.ppn },
                  { key: 'pph21', label: 'PPh Pasal 21 (Honorarium/Orang Pribadi)', enabled: 'pph21Enabled' as const, pct: 'pph21Percent' as const, amount: taxBreakdown.pph21 },
                  { key: 'pph22', label: 'PPh Pasal 22 (Pengadaan Barang)', enabled: 'pph22Enabled' as const, pct: 'pph22Percent' as const, amount: taxBreakdown.pph22 },
                  { key: 'pph23', label: 'PPh Pasal 23 (Jasa/Sewa/Katering)', enabled: 'pph23Enabled' as const, pct: 'pph23Percent' as const, amount: taxBreakdown.pph23 },
                ].map((tax) => (
                  <div
                    key={tax.key}
                    className={`p-4 rounded-xl border transition-colors ${
                      form.taxes[tax.enabled]
                        ? 'border-[#065F46] bg-emerald-50/40'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <label className="flex items-start justify-between gap-3 cursor-pointer">
                      <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-900">
                        <input
                          type="checkbox"
                          checked={form.taxes[tax.enabled]}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              taxes: { ...prev.taxes, [tax.enabled]: e.target.checked },
                            }))
                          }
                          className="w-4 h-4 accent-[#065F46] rounded"
                        />
                        {tax.label}
                      </span>
                    </label>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-slate-500">Tarif:</span>
                        <input
                          type="number"
                          min={0}
                          step={0.1}
                          value={form.taxes[tax.pct]}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              taxes: {
                                ...prev.taxes,
                                [tax.pct]: Math.max(0, Number(e.target.value)),
                              },
                            }))
                          }
                          className="w-20 px-2 py-1 rounded border border-slate-300 text-xs text-right tabular-nums bg-white"
                        />
                        <span className="text-xs text-slate-600">%</span>
                      </div>
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatRupiah(tax.amount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-5 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
                <div className="flex justify-between text-sm text-slate-700">
                  <span>Nilai Bruto</span>
                  <span className="font-semibold tabular-nums">{formatRupiah(taxBreakdown.bruto)}</span>
                </div>
                <div className="flex justify-between text-sm text-slate-700">
                  <span>Total Potongan Pajak</span>
                  <span className="font-semibold text-rose-700 tabular-nums">
                    - {formatRupiah(taxBreakdown.totalTax)}
                  </span>
                </div>
                <div className="pt-2.5 border-t border-slate-200 flex justify-between items-baseline">
                  <span className="text-sm font-bold text-slate-900">Nilai Netto Dibayarkan</span>
                  <span className="text-xl font-bold text-[#065F46] tabular-nums">
                    {formatRupiah(taxBreakdown.netto)}
                  </span>
                </div>
                <p className="text-xs text-slate-600 italic pt-1">
                  Terbilang (Bruto): &ldquo;{terbilang(taxBreakdown.bruto)}&rdquo;
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status Pembayaran
                  </label>
                  <select
                    value={form.paidStatus}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        paidStatus: e.target.value as 'Lunas' | 'Belum Lunas',
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="Lunas">Lunas Dibayar</option>
                    <option value="Belum Lunas">Belum Lunas</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Pelunasan
                  </label>
                  <input
                    type="date"
                    value={form.paidDate}
                    onChange={(e) => setForm((prev) => ({ ...prev, paidDate: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  Checklist Kelengkapan Berkas Fisik
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { key: 'notaStruk' as const, label: 'Nota / Struk Pembayaran Asli' },
                    { key: 'buktiTransfer' as const, label: 'Bukti Transfer Bank / Kas' },
                    { key: 'fakturInvoice' as const, label: 'Faktur / Invoice Penyedia' },
                    { key: 'suratPesanan' as const, label: 'Surat / Nota Pesanan' },
                    { key: 'bast' as const, label: 'Berita Acara Serah Terima (BAST)' },
                    { key: 'daftarHonor' as const, label: 'Daftar Tanda Terima Honor' },
                    { key: 'sppdSuratTugas' as const, label: 'Surat Tugas & SPPD Berstempel' },
                    { key: 'buktiPajak' as const, label: 'Bukti Setor Pajak / NTPN' },
                    { key: 'dokumentasiFoto' as const, label: 'Foto Dokumentasi Kegiatan' },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer text-sm text-slate-800"
                    >
                      <input
                        type="checkbox"
                        checked={form.checklist[item.key]}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            checklist: {
                              ...prev.checklist,
                              [item.key]: e.target.checked,
                            },
                          }))
                        }
                        className="w-4 h-4 accent-[#065F46] rounded"
                      />
                      {item.label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Dokumentasi Foto Kegiatan ({form.photos.length}/4)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Foto dikompresi otomatis (maks. lebar 1024px) agar penyimpanan perangkat tetap ringan.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={watermarkEnabled}
                        onChange={(e) => setWatermarkEnabled(e.target.checked)}
                        className="accent-[#065F46]"
                      />
                      Watermark tanggal
                    </label>
                    <label
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        form.photos.length >= 4
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          : 'bg-[#065F46] hover:bg-[#047857] text-white'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingPhoto ? 'Memproses...' : 'Unggah Foto'}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={form.photos.length >= 4 || uploadingPhoto}
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {form.photos.length === 0 ? (
                  <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center text-slate-500">
                    <ImageIcon className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                    <p className="text-sm">Belum ada foto dokumentasi kegiatan diunggah.</p>
                    <p className="text-xs mt-1">
                      Dapat diunggah sekarang atau ditambahkan nanti sebelum pengajuan verifikasi.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {form.photos.map((ph) => (
                      <div
                        key={ph.id}
                        className="border border-slate-200 rounded-xl overflow-hidden bg-white"
                      >
                        <div className="relative aspect-[16/10] bg-slate-100">
                          <img
                            src={ph.dataUrl}
                            alt={ph.caption}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                photos: prev.photos.filter((x) => x.id !== ph.id),
                              }))
                            }
                            className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-900/70 text-white hover:bg-rose-600 transition-colors"
                            aria-label="Hapus foto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="p-2.5">
                          <input
                            type="text"
                            value={ph.caption}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                photos: prev.photos.map((x) =>
                                  x.id === ph.id ? { ...x, caption: e.target.value } : x
                                ),
                              }))
                            }
                            placeholder="Keterangan foto kegiatan..."
                            className="w-full px-2.5 py-1.5 rounded border border-slate-200 text-xs"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor Map / Ordner Fisik
                  </label>
                  <input
                    type="text"
                    value={form.archive.folderNumber}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        archive: { ...prev.archive, folderNumber: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tautan Cadangan Google Drive (opsional)
                  </label>
                  <input
                    type="url"
                    value={form.archive.driveUrl}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        archive: { ...prev.archive, driveUrl: e.target.value },
                      }))
                    }
                    placeholder="https://drive.google.com/..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-sm font-medium text-slate-700"
              >
                <ChevronLeft className="w-4 h-4" />
                Sebelumnya
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {step < 4 ? (
              <button
                type="button"
                onClick={() => {
                  if (validateStep(step)) setStep((s) => s + 1);
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-sm font-semibold"
              >
                Selanjutnya
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-sm font-semibold text-slate-800"
                >
                  <Save className="w-4 h-4" />
                  Simpan Draft
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-sm font-semibold"
                >
                  <Send className="w-4 h-4" />
                  Simpan & Ajukan Verifikasi
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
