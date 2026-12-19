import React, { useState } from 'react';
import { Building2, Users, Plus, Edit3, Trash2, X, Save } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { GtkMember, Vendor } from '../types/spj';

export function MasterDataView() {
  const { db, upsertVendor, deleteVendor, upsertGtk, deleteGtk, notify, confirm } = useApp();
  const [tab, setTab] = useState<'vendors' | 'gtk'>('vendors');

  const [vendorModal, setVendorModal] = useState<Vendor | null>(null);
  const [gtkModal, setGtkModal] = useState<GtkMember | null>(null);

  const openNewVendor = () => {
    setVendorModal({
      id: `vnd-${Date.now()}`,
      name: '',
      ownerName: '',
      address: '',
      npwp: '',
      bankName: '',
      bankAccount: '',
      phone: '',
    });
  };

  const openNewGtk = () => {
    setGtkModal({
      id: `gtk-${Date.now()}`,
      name: '',
      roleTitle: '',
      niyOrNip: '',
      npwp: '',
      bankName: '',
      bankAccount: '',
      phone: '',
    });
  };

  const handleSaveVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorModal || !vendorModal.name.trim()) {
      notify('Nama rekanan / toko wajib diisi.', 'error');
      return;
    }
    upsertVendor(vendorModal);
    setVendorModal(null);
    notify('Data rekanan berhasil disimpan.', 'success');
  };

  const handleSaveGtk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gtkModal || !gtkModal.name.trim()) {
      notify('Nama lengkap GTK / penerima honor wajib diisi.', 'error');
      return;
    }
    upsertGtk(gtkModal);
    setGtkModal(null);
    notify('Data GTK / penerima honor berhasil disimpan.', 'success');
  };

  const handleDeleteVendor = async (v: Vendor) => {
    const ok = await confirm({
      title: 'Hapus Rekanan?',
      message: `Data rekanan "${v.name}" akan dihapus dari daftar referensi.`,
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return;
    deleteVendor(v.id);
    notify('Data rekanan dihapus.', 'info');
  };

  const handleDeleteGtk = async (g: GtkMember) => {
    const ok = await confirm({
      title: 'Hapus Data GTK?',
      message: `Data "${g.name}" akan dihapus dari daftar penerima honor/SPPD.`,
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return;
    deleteGtk(g.id);
    notify('Data GTK dihapus.', 'info');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Database Rekanan & GTK / Penerima Honor
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Referensi cepat untuk pengisian otomatis saat membuat transaksi SPJ baru.
          </p>
        </div>
        <button
          type="button"
          onClick={tab === 'vendors' ? openNewVendor : openNewGtk}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          {tab === 'vendors' ? 'Tambah Rekanan' : 'Tambah GTK / Penerima'}
        </button>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
        <button
          type="button"
          onClick={() => setTab('vendors')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors ${
            tab === 'vendors'
              ? 'bg-white text-[#065F46] shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Rekanan / Penyedia ({db.vendors.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('gtk')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors ${
            tab === 'gtk'
              ? 'bg-white text-[#065F46] shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-4 h-4" />
          GTK / Penerima Honor ({db.gtkMembers.length})
        </button>
      </div>

      {tab === 'vendors' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Nama Toko / Penyedia</th>
                  <th className="text-left px-4 py-3 font-semibold">Alamat & Kontak</th>
                  <th className="text-left px-4 py-3 font-semibold">NPWP & Rekening</th>
                  <th className="text-right px-4 py-3 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.vendors.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{v.name}</div>
                      <div className="text-xs text-slate-500">Pemilik: {v.ownerName || '-'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <div>{v.address || '-'}</div>
                      <div className="text-slate-500 mt-0.5">{v.phone || '-'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 tabular-nums">
                      <div>NPWP: {v.npwp || '-'}</div>
                      <div className="text-slate-500 mt-0.5">
                        {v.bankName ? `${v.bankName} · ${v.bankAccount}` : '-'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setVendorModal({ ...v })}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                          aria-label={`Edit ${v.name}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVendor(v)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                          aria-label={`Hapus ${v.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Nama Lengkap & Jabatan</th>
                  <th className="text-left px-4 py-3 font-semibold">NIY / NIP & Kontak</th>
                  <th className="text-left px-4 py-3 font-semibold">NPWP & Rekening</th>
                  <th className="text-right px-4 py-3 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.gtkMembers.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{g.name}</div>
                      <div className="text-xs text-slate-500">{g.roleTitle || '-'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 tabular-nums">
                      <div>NIY/NIP: {g.niyOrNip || '-'}</div>
                      <div className="text-slate-500 mt-0.5">{g.phone || '-'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 tabular-nums">
                      <div>NPWP: {g.npwp || '-'}</div>
                      <div className="text-slate-500 mt-0.5">
                        {g.bankName ? `${g.bankName} · ${g.bankAccount}` : '-'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setGtkModal({ ...g })}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                          aria-label={`Edit ${g.name}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGtk(g)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                          aria-label={`Hapus ${g.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Vendor Modal */}
      {vendorModal && (
        <div className="no-print fixed inset-0 z-[95] bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleSaveVendor}
            className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Data Rekanan / Penyedia</h3>
              <button type="button" onClick={() => setVendorModal(null)} className="p-1 text-slate-400 hover:text-slate-700" aria-label="Tutup">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input type="text" required placeholder="Nama Toko / CV / PT *" value={vendorModal.name} onChange={(e) => setVendorModal({ ...vendorModal, name: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
              <input type="text" placeholder="Nama Pemilik / Direktur" value={vendorModal.ownerName} onChange={(e) => setVendorModal({ ...vendorModal, ownerName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input type="text" placeholder="Nomor Telepon" value={vendorModal.phone} onChange={(e) => setVendorModal({ ...vendorModal, phone: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input type="text" placeholder="Alamat Lengkap" value={vendorModal.address} onChange={(e) => setVendorModal({ ...vendorModal, address: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
              <input type="text" placeholder="NPWP (opsional)" value={vendorModal.npwp} onChange={(e) => setVendorModal({ ...vendorModal, npwp: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input type="text" placeholder="Nama Bank" value={vendorModal.bankName} onChange={(e) => setVendorModal({ ...vendorModal, bankName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input type="text" placeholder="Nomor Rekening" value={vendorModal.bankAccount} onChange={(e) => setVendorModal({ ...vendorModal, bankAccount: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setVendorModal(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700">Batal</button>
              <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold">
                <Save className="w-3.5 h-3.5" /> Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* GTK Modal */}
      {gtkModal && (
        <div className="no-print fixed inset-0 z-[95] bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleSaveGtk}
            className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Data GTK / Penerima Honor</h3>
              <button type="button" onClick={() => setGtkModal(null)} className="p-1 text-slate-400 hover:text-slate-700" aria-label="Tutup">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input type="text" required placeholder="Nama Lengkap beserta Gelar *" value={gtkModal.name} onChange={(e) => setGtkModal({ ...gtkModal, name: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
              <input type="text" placeholder="Jabatan / Peran" value={gtkModal.roleTitle} onChange={(e) => setGtkModal({ ...gtkModal, roleTitle: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input type="text" placeholder="NIY / NIP" value={gtkModal.niyOrNip} onChange={(e) => setGtkModal({ ...gtkModal, niyOrNip: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input type="text" placeholder="No. Telepon" value={gtkModal.phone} onChange={(e) => setGtkModal({ ...gtkModal, phone: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input type="text" placeholder="NPWP (opsional)" value={gtkModal.npwp} onChange={(e) => setGtkModal({ ...gtkModal, npwp: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input type="text" placeholder="Nama Bank" value={gtkModal.bankName} onChange={(e) => setGtkModal({ ...gtkModal, bankName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input type="text" placeholder="Nomor Rekening" value={gtkModal.bankAccount} onChange={(e) => setGtkModal({ ...gtkModal, bankAccount: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setGtkModal(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700">Batal</button>
              <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold">
                <Save className="w-3.5 h-3.5" /> Simpan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
