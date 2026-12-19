import React, { useEffect, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Upload,
  Save,
  Download,
  RotateCcw,
  Shield,
  Cloud,
  RefreshCw,
  LogOut,
  Users,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { DocTemplateId, KopLine } from '../types/spj';
import {
  DOC_TEMPLATE_LABELS,
  generateDocNumber,
  validateBackupJson,
} from '../utils/spjLogic';
import { compressImageFile, estimateStorageKb } from '../utils/storage';
import { downloadJsonFile } from '../utils/exportExcel';
import {
  FIREBASE_PROJECT_ID,
  type CloudMemberProfile,
  type CloudRole,
} from '../services/firebaseService';
import { KopSuratBlock } from './SpjDocumentTemplates';

export function SettingsView() {
  const {
    db,
    activeYear,
    updateSettings,
    replaceDatabase,
    reloadSeedData,
    clearAllTransactions,
    cloudUser,
    cloudMember,
    cloudStatus,
    cloudError,
    signInCloud,
    signOutCloud,
    uploadLocalToCloud,
    loadCloudMembers,
    changeCloudMemberRole,
    notify,
    confirm,
  } = useApp();

  const [tab, setTab] = useState<'kop' | 'profil' | 'format' | 'akun' | 'cloud' | 'data'>('kop');
  const [newYearInput, setNewYearInput] = useState('');
  const [bendaharaPass, setBendaharaPass] = useState('');
  const [kepsekPass, setKepsekPass] = useState('');
  const [members, setMembers] = useState<CloudMemberProfile[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const isCloudAdmin = cloudMember?.role === 'admin';

  const refreshMembers = async () => {
    if (!isCloudAdmin) return;
    setLoadingMembers(true);
    try {
      const list = await loadCloudMembers();
      setMembers(list);
    } catch {
      notify('Gagal memuat daftar anggota tim.', 'error');
    } finally {
      setLoadingMembers(false);
    }
  };

  useEffect(() => {
    if (tab === 'cloud' && isCloudAdmin) {
      void refreshMembers();
    }
  }, [tab, isCloudAdmin]);

  const { school } = db.settings;

  const updateKopLine = (id: string, patch: Partial<KopLine>) => {
    updateSettings((prev) => ({
      ...prev,
      school: {
        ...prev.school,
        kopLines: prev.school.kopLines.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      },
    }));
  };

  const moveKopLine = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= school.kopLines.length) return;
    updateSettings((prev) => {
      const list = [...prev.school.kopLines];
      const [item] = list.splice(index, 1);
      list.splice(nextIdx, 0, item);
      return { ...prev, school: { ...prev.school, kopLines: list } };
    });
  };

  const addKopLine = () => {
    updateSettings((prev) => ({
      ...prev,
      school: {
        ...prev.school,
        kopLines: [
          ...prev.school.kopLines,
          {
            id: `kop-${Date.now()}`,
            text: 'BARIS KOP SURAT BARU',
            fontSizePt: 10,
            bold: false,
            align: 'center',
          },
        ],
      },
    }));
  };

  const removeKopLine = (id: string) => {
    updateSettings((prev) => ({
      ...prev,
      school: {
        ...prev.school,
        kopLines: prev.school.kopLines.filter((l) => l.id !== id),
      },
    }));
  };

  const handleLogoUpload = async (
    side: 'left' | 'right',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, {
        maxWidth: 360,
        quality: 0.92,
        preserveAlpha: true,
      });
      updateSettings((prev) => ({
        ...prev,
        school: {
          ...prev.school,
          ...(side === 'left' ? { logoLeftDataUrl: dataUrl } : { logoRightDataUrl: dataUrl }),
        },
      }));
      notify(`Logo ${side === 'left' ? 'Kiri' : 'Kanan'} berhasil diperbarui.`, 'success');
    } catch {
      notify('Gagal memproses file logo.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddYear = () => {
    const y = parseInt(newYearInput, 10);
    if (!y || y < 2020 || y > 2045) {
      notify('Masukkan tahun anggaran valid (2020–2045).', 'error');
      return;
    }
    if (db.settings.availableYears.includes(y)) {
      notify(`Tahun Anggaran ${y} sudah tersedia.`, 'info');
      return;
    }
    updateSettings((prev) => ({
      ...prev,
      availableYears: [...prev.availableYears, y].sort((a, b) => a - b),
      budgetByYear: {
        ...prev.budgetByYear,
        [y]: { reguler: 185000000, kinerja: 45000000 },
      },
    }));
    setNewYearInput('');
    notify(`Tahun Anggaran ${y} ditambahkan.`, 'success');
  };

  const handleSavePasswords = () => {
    if (!bendaharaPass.trim() && !kepsekPass.trim()) {
      notify('Isi minimal satu kata sandi baru untuk diubah.', 'error');
      return;
    }
    updateSettings((prev) => ({
      ...prev,
      accounts: prev.accounts.map((acc) => {
        if (acc.role === 'bendahara' && bendaharaPass.trim()) {
          return { ...acc, password: bendaharaPass.trim() };
        }
        if (acc.role === 'kepsek' && kepsekPass.trim()) {
          return { ...acc, password: kepsekPass.trim() };
        }
        return acc;
      }),
    }));
    setBendaharaPass('');
    setKepsekPass('');
    notify('Kata sandi akun lokal berhasil diperbarui.', 'success');
  };

  const handleRestoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const valid = validateBackupJson(parsed);
      if (!valid.ok || !valid.payload) {
        notify(valid.error || 'Struktur file cadangan tidak valid.', 'error');
        return;
      }
      const ok = await confirm({
        title: 'Pulihkan Cadangan Data?',
        message: `Seluruh data lokal saat ini akan diganti dengan ${valid.payload.transactions.length} transaksi dari file cadangan.`,
        confirmLabel: 'Ya, Pulihkan',
      });
      if (!ok) return;
      replaceDatabase(valid.payload);
      notify('Cadangan database berhasil dipulihkan.', 'success');
    } catch {
      notify('Gagal membaca file JSON cadangan.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleResetSeed = async () => {
    const ok = await confirm({
      title: 'Muat Ulang Data Contoh?',
      message: 'Seluruh perubahan saat ini akan dikembalikan ke data awal SMP Islam Al Azhar 6 Bekasi TA 2027.',
      confirmLabel: 'Muat Ulang',
      danger: true,
    });
    if (!ok) return;
    reloadSeedData();
    notify('Data contoh berhasil dimuat ulang.', 'success');
  };

  const handleClearAll = async () => {
    const first = await confirm({
      title: 'Hapus Semua Transaksi? (Langkah 1/2)',
      message: 'Semua transaksi SPJ di seluruh tahun anggaran akan dihapus. Profil sekolah dan KOP surat tetap disimpan.',
      confirmLabel: 'Lanjutkan',
      danger: true,
    });
    if (!first) return;
    const second = await confirm({
      title: 'Konfirmasi Akhir Penghapusan (Langkah 2/2)',
      message: 'Tindakan ini tidak dapat dibatalkan kecuali Anda memiliki file backup .json. Hapus sekarang?',
      confirmLabel: 'Ya, Hapus Semua',
      danger: true,
    });
    if (!second) return;
    clearAllTransactions();
    notify('Seluruh transaksi telah dikosongkan.', 'info');
  };

  const activeBudget = db.settings.budgetByYear[activeYear] || {
    reguler: 185000000,
    kinerja: 45000000,
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Pengaturan Sistem, KOP & Keamanan Data
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Seluruh perubahan otomatis tersimpan secara lokal di perangkat ini.
          </p>
        </div>
        <button
          type="button"
          onClick={() => notify('Pengaturan berhasil disimpan.', 'success')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold whitespace-nowrap"
        >
          <Save className="w-4 h-4" />
          Simpan Pengaturan
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
        {[
          { id: 'kop' as const, label: 'KOP Surat & Logo' },
          { id: 'profil' as const, label: 'Profil & Penandatangan' },
          { id: 'format' as const, label: 'Penomoran, Pajak & Cetak' },
          { id: 'akun' as const, label: 'Akun Login Lokal' },
          { id: 'cloud' as const, label: 'Sinkronisasi Cloud' },
          { id: 'data' as const, label: 'Backup & Database' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-white text-[#065F46] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'kop' && (
        <div className="space-y-5">
          {/* Live Preview */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs font-semibold text-slate-500 mb-3">
              Pratinjau Langsung KOP Surat (A4 Resmi)
            </div>
            <div className="max-w-3xl mx-auto p-6 bg-white border border-slate-300 font-doc-serif">
              <KopSuratBlock school={school} />
            </div>
          </div>

          {/* Logo Uploads */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src={school.logoLeftDataUrl}
                  alt="Logo Kiri"
                  className="w-14 h-14 rounded-lg border border-slate-200 p-1 object-contain"
                />
                <div>
                  <div className="text-sm font-semibold text-slate-900">Logo Kiri (YWAM / YPI)</div>
                  <div className="text-xs text-slate-500">PNG/JPG/SVG transparan disarankan</div>
                </div>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#065F46]" />
                Unggah
                <input type="file" accept="image/*" onChange={(e) => handleLogoUpload('left', e)} className="hidden" />
              </label>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src={school.logoRightDataUrl}
                  alt="Logo Kanan"
                  className="w-14 h-14 rounded-lg border border-slate-200 p-1 object-contain"
                />
                <div>
                  <div className="text-sm font-semibold text-slate-900">Logo Kanan (Sekolah)</div>
                  <div className="text-xs text-slate-500">Logo SMPIA 6 atau Tut Wuri</div>
                </div>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#065F46]" />
                Unggah
                <input type="file" accept="image/*" onChange={(e) => handleLogoUpload('right', e)} className="hidden" />
              </label>
            </div>
          </div>

          {/* KOP Lines Editor */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Baris Teks KOP Surat</h3>
              <button
                type="button"
                onClick={addKopLine}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Baris
              </button>
            </div>

            <div className="space-y-2.5">
              {school.kopLines.map((line, idx) => (
                <div
                  key={line.id}
                  className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 flex flex-col lg:flex-row lg:items-center gap-2.5"
                >
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveKopLine(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded border border-slate-200 bg-white disabled:opacity-30"
                      aria-label="Naikkan baris"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveKopLine(idx, 1)}
                      disabled={idx === school.kopLines.length - 1}
                      className="p-1.5 rounded border border-slate-200 bg-white disabled:opacity-30"
                      aria-label="Turunkan baris"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={line.text}
                    onChange={(e) => updateKopLine(line.id, { text: e.target.value })}
                    className="flex-1 px-3 py-1.5 rounded border border-slate-300 bg-white text-sm"
                  />
                  <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
                    <input
                      type="number"
                      min={7}
                      max={28}
                      step={0.5}
                      value={line.fontSizePt}
                      onChange={(e) =>
                        updateKopLine(line.id, { fontSizePt: Number(e.target.value) || 10 })
                      }
                      className="w-16 px-2 py-1.5 rounded border border-slate-300 bg-white text-right tabular-nums"
                      aria-label="Ukuran font pt"
                    />
                    <span className="text-slate-500">pt</span>
                    <button
                      type="button"
                      onClick={() => updateKopLine(line.id, { bold: !line.bold })}
                      className={`px-2.5 py-1.5 rounded border font-bold ${
                        line.bold
                          ? 'bg-[#065F46] text-white border-[#065F46]'
                          : 'bg-white text-slate-600 border-slate-300'
                      }`}
                    >
                      B
                    </button>
                    <select
                      value={line.align}
                      onChange={(e) =>
                        updateKopLine(line.id, {
                          align: e.target.value as 'left' | 'center' | 'right',
                        })
                      }
                      className="px-2 py-1.5 rounded border border-slate-300 bg-white"
                      aria-label="Perataan teks"
                    >
                      <option value="left">Kiri</option>
                      <option value="center">Tengah</option>
                      <option value="right">Kanan</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeKopLine(line.id)}
                      className="p-1.5 rounded border border-slate-200 bg-white text-slate-400 hover:text-rose-600"
                      aria-label="Hapus baris"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'profil' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Identitas Satuan Pendidikan</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Sekolah</label>
                <input
                  type="text"
                  value={school.name}
                  onChange={(e) =>
                    updateSettings((p) => ({ ...p, school: { ...p.school, name: e.target.value } }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">NPSN</label>
                <input
                  type="text"
                  value={school.npsn}
                  onChange={(e) =>
                    updateSettings((p) => ({ ...p, school: { ...p.school, npsn: e.target.value } }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Naungan / Yayasan</label>
                <input
                  type="text"
                  value={school.foundation}
                  onChange={(e) =>
                    updateSettings((p) => ({ ...p, school: { ...p.school, foundation: e.target.value } }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Alamat Sekolah</label>
                <input
                  type="text"
                  value={school.address}
                  onChange={(e) =>
                    updateSettings((p) => ({ ...p, school: { ...p.school, address: e.target.value } }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">4 Penandatangan Resmi</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(
                [
                  { key: 'kepsek', title: 'Kepala Sekolah' },
                  { key: 'bendahara', title: 'Bendahara BOSP' },
                  { key: 'komite', title: 'Ketua Komite Sekolah' },
                  { key: 'yayasan', title: 'Perwakilan Yayasan' },
                ] as const
              ).map((sig) => (
                <div key={sig.key} className="p-4 rounded-lg border border-slate-200 bg-slate-50/40 space-y-2.5 text-sm">
                  <div className="text-xs font-bold text-[#065F46]">{sig.title}</div>
                  <input
                    type="text"
                    placeholder="Nama Lengkap"
                    value={school.signatories[sig.key].name}
                    onChange={(e) =>
                      updateSettings((p) => ({
                        ...p,
                        school: {
                          ...p.school,
                          signatories: {
                            ...p.school.signatories,
                            [sig.key]: { ...p.school.signatories[sig.key], name: e.target.value },
                          },
                        },
                      }))
                    }
                    className="w-full px-3 py-1.5 rounded border border-slate-300 bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Label Jabatan"
                    value={school.signatories[sig.key].roleLabel}
                    onChange={(e) =>
                      updateSettings((p) => ({
                        ...p,
                        school: {
                          ...p.school,
                          signatories: {
                            ...p.school.signatories,
                            [sig.key]: { ...p.school.signatories[sig.key], roleLabel: e.target.value },
                          },
                        },
                      }))
                    }
                    className="w-full px-3 py-1.5 rounded border border-slate-300 bg-white text-xs"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="NIY./NIP."
                      value={school.signatories[sig.key].idLabel}
                      onChange={(e) =>
                        updateSettings((p) => ({
                          ...p,
                          school: {
                            ...p.school,
                            signatories: {
                              ...p.school.signatories,
                              [sig.key]: { ...p.school.signatories[sig.key], idLabel: e.target.value },
                            },
                          },
                        }))
                      }
                      className="px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Nomor NIY/NIP (opsional)"
                      value={school.signatories[sig.key].idNumber}
                      onChange={(e) =>
                        updateSettings((p) => ({
                          ...p,
                          school: {
                            ...p.school,
                            signatories: {
                              ...p.school.signatories,
                              [sig.key]: { ...p.school.signatories[sig.key], idNumber: e.target.value },
                            },
                          },
                        }))
                      }
                      className="col-span-2 px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs tabular-nums"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Pagu Anggaran TA {activeYear} & Tambah Tahun Anggaran
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Pagu BOSP Reguler TA {activeYear} (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={activeBudget.reguler}
                  onChange={(e) =>
                    updateSettings((p) => ({
                      ...p,
                      budgetByYear: {
                        ...p.budgetByYear,
                        [activeYear]: { ...activeBudget, reguler: Number(e.target.value) || 0 },
                      },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Pagu BOSP Kinerja TA {activeYear} (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={activeBudget.kinerja}
                  onChange={(e) =>
                    updateSettings((p) => ({
                      ...p,
                      budgetByYear: {
                        ...p.budgetByYear,
                        [activeYear]: { ...activeBudget, kinerja: Number(e.target.value) || 0 },
                      },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
                />
              </div>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <input
                type="number"
                placeholder="Tambah TA baru (mis. 2029)"
                value={newYearInput}
                onChange={(e) => setNewYearInput(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs w-52 tabular-nums"
              />
              <button
                type="button"
                onClick={handleAddYear}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold"
              >
                Tambah TA
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'format' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Format Penomoran Bukti Otomatis
            </h3>
            <p className="text-xs text-slate-500">
              Token tersedia: <code>{'{NO}'}</code>, <code>{'{BLN_ROMAWI}'}</code>,{' '}
              <code>{'{BLN}'}</code>, <code>{'{TAHUN}'}</code>, <code>{'{THP}'}</code>
            </p>
            <input
              type="text"
              value={db.settings.numberingPattern}
              onChange={(e) =>
                updateSettings((p) => ({ ...p, numberingPattern: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
            />
            <div className="text-xs text-slate-600 bg-emerald-50/60 border border-emerald-200 rounded-lg px-3 py-2">
              Pratinjau hasil:{' '}
              <strong className="text-[#065F46] font-mono">
                {generateDocNumber(
                  db.settings.numberingPattern,
                  db.settings.nextSequence,
                  `${activeYear}-03-15`,
                  1
                )}
              </strong>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Tarif Pajak Default (%)</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              {[
                { key: 'ppnPercent' as const, label: 'PPN (%)' },
                { key: 'pph21Percent' as const, label: 'PPh 21 (%)' },
                { key: 'pph22Percent' as const, label: 'PPh 22 (%)' },
                { key: 'pph23Percent' as const, label: 'PPh 23 (%)' },
              ].map((t) => (
                <div key={t.key}>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t.label}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={db.settings.defaultTaxRates[t.key]}
                    onChange={(e) =>
                      updateSettings((p) => ({
                        ...p,
                        defaultTaxRates: {
                          ...p.defaultTaxRates,
                          [t.key]: Math.max(0, Number(e.target.value)),
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Dokumen Otomatis Dicentang Saat Cetak Bundel SPJ
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
              {(Object.keys(DOC_TEMPLATE_LABELS) as DocTemplateId[]).map((id) => (
                <label
                  key={id}
                  className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(db.settings.defaultPrintDocs[id])}
                    onChange={(e) =>
                      updateSettings((p) => ({
                        ...p,
                        defaultPrintDocs: {
                          ...p.defaultPrintDocs,
                          [id]: e.target.checked,
                        },
                      }))
                    }
                    className="w-4 h-4 accent-[#065F46]"
                  />
                  <span>{DOC_TEMPLATE_LABELS[id]}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'akun' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 max-w-2xl">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Shield className="w-4 h-4 text-[#065F46]" />
            Pengelolaan Kata Sandi / PIN Akun Lokal
          </div>
          <p className="text-xs text-slate-500">
            Biarkan kosong jika tidak ingin mengubah kata sandi akun tertentu.
          </p>
          <div className="space-y-3 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kata Sandi Baru — Bendahara BOSP
              </label>
              <input
                type="password"
                value={bendaharaPass}
                onChange={(e) => setBendaharaPass(e.target.value)}
                placeholder="Masukkan PIN / kata sandi baru"
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kata Sandi Baru — Kepala Sekolah
              </label>
              <input
                type="password"
                value={kepsekPass}
                onChange={(e) => setKepsekPass(e.target.value)}
                placeholder="Masukkan PIN / kata sandi baru"
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={handleSavePasswords}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold"
          >
            <Save className="w-4 h-4" />
            Simpan Perubahan PIN
          </button>
        </div>
      )}

      {tab === 'cloud' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#065F46] flex items-center justify-center shrink-0">
                  <Cloud className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Sinkronisasi Database Online (Firebase Firestore)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Sinkronkan transaksi SPJ, KOP surat, rekanan, dan data GTK secara real-time antar-perangkat Bendahara dan Kepala Sekolah.
                  </p>
                </div>
              </div>

              {cloudUser ? (
                <button
                  type="button"
                  onClick={() => void signOutCloud()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar Google
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInCloud()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold shrink-0"
                >
                  <Cloud className="w-4 h-4" />
                  Masuk dengan Google
                </button>
              )}
            </div>

            {cloudUser ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-slate-500">Akun Google: </span>
                    <strong className="text-slate-900">{cloudUser.email}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Peran Cloud: </span>
                    <strong className="text-[#065F46] uppercase">
                      {cloudMember?.role === 'admin'
                        ? 'Admin Sekolah'
                        : cloudMember?.role === 'kepsek'
                          ? 'Kepala Sekolah'
                          : cloudMember?.role === 'bendahara'
                            ? 'Bendahara BOSP'
                            : 'Menunggu Persetujuan'}
                    </strong>
                  </div>
                </div>

                {cloudStatus === 'synced' && (
                  <div className="flex items-center gap-2 text-emerald-800 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-[#065F46]" />
                    Terhubung & tersinkron real-time dengan ruang kerja sekolah.
                  </div>
                )}

                {cloudStatus === 'pending_approval' && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Akun Anda berstatus <strong>Menunggu Persetujuan</strong>. Minta Admin sekolah untuk mengaktifkan peran <strong>Bendahara BOSP</strong> atau <strong>Kepala Sekolah</strong> di panel Manajemen Akses Tim.
                    </span>
                  </div>
                )}

                {cloudStatus === 'needs_upload' && isCloudAdmin && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
                    <span className="text-slate-800">
                      Ruang kerja cloud belum memiliki data. Unggah data lokal saat ini ({db.transactions.length} transaksi, {db.vendors.length} rekanan, {db.gtkMembers.length} GTK) sebagai data awal online.
                    </span>
                    <button
                      type="button"
                      onClick={() => void uploadLocalToCloud()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Unggah Data Lokal ke Cloud
                    </button>
                  </div>
                )}

                {cloudStatus === 'error' && (
                  <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="break-all">{cloudError || 'Terjadi gangguan koneksi Firestore.'}</span>
                  </div>
                )}

                {isCloudAdmin && cloudStatus === 'synced' && (
                  <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      Proyek Firebase: <code className="font-mono text-slate-700">{FIREBASE_PROJECT_ID}</code>
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: 'Unggah Ulang Data Lokal ke Cloud?',
                          message:
                            'Seluruh pengaturan, transaksi, rekanan, dan data GTK lokal saat ini akan dikirim ke database cloud.',
                          confirmLabel: 'Ya, Unggah',
                        });
                        if (ok) void uploadLocalToCloud();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Sinkronkan Ulang Data Lokal ke Cloud
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500 rounded-lg border border-slate-200 bg-slate-50 p-3">
                Saat ini Anda bekerja dalam <strong>Mode Lokal (Offline)</strong>. Masuk dengan akun Google untuk mulai menyinkronkan data lintas perangkat.
              </p>
            )}
          </div>

          {isCloudAdmin && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Users className="w-4 h-4 text-[#065F46]" />
                  Manajemen Akses Tim Sekolah
                </div>
                <button
                  type="button"
                  onClick={() => void refreshMembers()}
                  disabled={loadingMembers}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingMembers ? 'animate-spin' : ''}`} />
                  Muat Ulang
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Minta Bendahara atau rekan tim masuk dengan Google satu kali, lalu tentukan perannya di daftar berikut.
              </p>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="text-left px-3 py-2.5">Nama & Email Google</th>
                      <th className="text-left px-3 py-2.5">Peran Akses</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {members.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="px-3 py-4 text-center text-slate-500">
                          {loadingMembers ? 'Memuat daftar pengguna...' : 'Belum ada akun terdaftar.'}
                        </td>
                      </tr>
                    ) : (
                      members.map((m) => (
                        <tr key={m.uid}>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-slate-900">{m.displayName}</div>
                            <div className="text-slate-500">{m.email}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <select
                              value={m.role}
                              disabled={m.uid === cloudUser?.uid}
                              onChange={async (e) => {
                                const nextRole = e.target.value as CloudRole;
                                try {
                                  await changeCloudMemberRole(m.uid, nextRole, m.displayName);
                                  await refreshMembers();
                                } catch {
                                  notify('Gagal mengubah peran pengguna.', 'error');
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium disabled:bg-slate-100"
                            >
                              <option value="pending">Menunggu Persetujuan</option>
                              <option value="bendahara">Bendahara BOSP</option>
                              <option value="kepsek">Kepala Sekolah</option>
                              <option value="admin">Admin Sekolah</option>
                            </select>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-600 leading-relaxed">
            <strong className="text-slate-800">Saat dipasang di domain sendiri (e-spjbos.alsix.my.id):</strong>{' '}
            Tambahkan <code className="font-mono text-slate-800 bg-white px-1.5 py-0.5 rounded border border-slate-200">e-spjbos.alsix.my.id</code> pada menu{' '}
            <strong>Firebase Console → Authentication → Settings → Authorized domains</strong> agar tombol Masuk dengan Google berjalan lancar di domain tersebut.
          </div>
        </div>
      )}

      {tab === 'data' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Status Penyimpanan Lokal Perangkat
              </div>
              <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {db.transactions.length} transaksi · {db.vendors.length} rekanan ·{' '}
                {db.gtkMembers.length} GTK · Estimasi ukuran data {estimateStorageKb(db)} KB
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  downloadJsonFile(
                    db,
                    `backup-e-spj-bosp-alsix-${new Date().toISOString().slice(0, 10)}.json`
                  );
                  notify('File cadangan .json berhasil diunduh.', 'success');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                Ekspor Backup (.json)
              </button>
              <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
                <Upload className="w-4 h-4 text-[#065F46]" />
                Restore dari .json
                <input type="file" accept=".json" onChange={handleRestoreJson} className="hidden" />
              </label>
            </div>
          </div>

          <div className="bg-white border border-rose-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-rose-800">Pemeliharaan & Reset Data</h3>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleResetSeed}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold"
              >
                <RotateCcw className="w-4 h-4" />
                Muat Ulang Data Contoh TA 2027
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                <Trash2 className="w-4 h-4" />
                Hapus Semua Transaksi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
