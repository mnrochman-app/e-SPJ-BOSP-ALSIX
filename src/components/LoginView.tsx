import React, { useState } from 'react';
import { ShieldCheck, Lock, UserCheck, ArrowRight, Eye, EyeOff, Cloud } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { UserRole } from '../types/spj';

export function LoginView() {
  const { db, login, quickLogin, signInCloud, cloudStatus } = useApp();
  const [selectedRole, setSelectedRole] = useState<UserRole>('bendahara');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');

  const { school } = db.settings;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = login(selectedRole, password);
    if (!res.ok) setError(res.error || 'Gagal masuk.');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-5xl w-full mx-auto my-auto grid grid-cols-1 lg:grid-cols-12 gap-0 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        {/* Left Identity Panel */}
        <div className="lg:col-span-6 bg-[#065F46] text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          <div
            className="absolute inset-0 opacity-[0.06] pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, #FFFFFF 1px, transparent 0)',
              backgroundSize: '24px 24px',
            }}
          />
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-8">
              <img
                src={school.logoLeftDataUrl}
                alt="Logo Yayasan"
                className="w-12 h-12 rounded-full object-contain"
              />
              <img
                src={school.logoRightDataUrl}
                alt="Logo Sekolah"
                className="w-12 h-12 rounded-full object-contain"
              />
            </div>

            <p className="text-xs font-medium tracking-wider uppercase text-[#F3DFA8] mb-2">
              {school.name}
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-white mb-4">
              e-SPJ BOSP ALSIX
            </h1>
            <p className="text-sm sm:text-base text-emerald-100 leading-relaxed max-w-md">
              Sistem Pengelolaan, Verifikasi Internal, Arsip Digital, dan Pencetakan Otomatis Dokumen Pertanggungjawaban Dana BOSP secara luring (offline-first).
            </p>
          </div>

          <div className="relative z-10 mt-10 pt-6 border-t border-emerald-700/80 space-y-2 text-xs text-emerald-100">
            <div className="flex items-center justify-between gap-4">
              <span className="text-emerald-200">NPSN</span>
              <span className="font-medium tabular-nums text-white">{school.npsn}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-emerald-200">Naungan</span>
              <span className="font-medium text-white text-right">
                YWAM Jakapermai · YPI Al Azhar
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-emerald-200">Penyimpanan</span>
              <span className="font-medium text-white">Lokal Perangkat (Offline-First)</span>
            </div>
          </div>
        </div>

        {/* Right Login Form Panel */}
        <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-slate-900">
              Masuk Ruang Kerja
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Pilih peran pengguna lokal Anda untuk mengakses pengelolaan atau persetujuan SPJ.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                Peran Pengguna
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRole('bendahara');
                    setError('');
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-colors ${
                    selectedRole === 'bendahara'
                      ? 'border-[#065F46] bg-emerald-50/70'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <UserCheck
                      className={`w-4 h-4 ${
                        selectedRole === 'bendahara' ? 'text-[#065F46]' : 'text-slate-400'
                      }`}
                    />
                    <span className="text-[11px] font-medium text-slate-500">Operasional</span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900">Bendahara BOSP</div>
                  <div className="text-xs text-slate-500 mt-0.5 truncate">
                    {school.signatories.bendahara.name}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedRole('kepsek');
                    setError('');
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-colors ${
                    selectedRole === 'kepsek'
                      ? 'border-[#065F46] bg-emerald-50/70'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <ShieldCheck
                      className={`w-4 h-4 ${
                        selectedRole === 'kepsek' ? 'text-[#065F46]' : 'text-slate-400'
                      }`}
                    />
                    <span className="text-[11px] font-medium text-slate-500">Approver</span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900">Kepala Sekolah</div>
                  <div className="text-xs text-slate-500 mt-0.5 truncate">
                    {school.signatories.kepsek.name}
                  </div>
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Kata Sandi / PIN Lokal
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan PIN (default demo: 123)"
                  className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label={showPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {error && (
                <p className="text-xs text-rose-600 mt-1.5 font-medium" role="alert">
                  {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-sm font-semibold transition-colors"
            >
              Masuk sebagai {selectedRole === 'kepsek' ? 'Kepala Sekolah' : 'Bendahara BOSP'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 space-y-4">
            <div>
              <button
                type="button"
                onClick={() => void signInCloud()}
                disabled={cloudStatus === 'connecting'}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-emerald-300 bg-emerald-50/70 hover:bg-emerald-50 text-xs font-semibold text-[#065F46] transition-colors disabled:opacity-60"
              >
                <Cloud className="w-4 h-4" />
                {cloudStatus === 'connecting'
                  ? 'Menghubungkan ke Google...'
                  : 'Masuk dengan Google (Sinkronisasi Online)'}
              </button>
              <p className="text-[11px] text-slate-500 mt-1.5 leading-snug">
                Gunakan akun Google untuk sinkronisasi otomatis antar-perangkat Bendahara dan Kepala Sekolah.
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500 mb-2">
                Akses Cepat Demo Lokal (tanpa mengetik PIN)
              </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => quickLogin('bendahara')}
                className="py-2 px-3 rounded-lg border border-slate-200 hover:border-[#065F46] hover:bg-emerald-50/50 text-xs font-semibold text-slate-700 hover:text-[#065F46] transition-colors"
              >
                Demo Bendahara BOSP
              </button>
              <button
                type="button"
                onClick={() => quickLogin('kepsek')}
                className="py-2 px-3 rounded-lg border border-[#C8A045]/60 hover:bg-[#FBF6EA] text-xs font-semibold text-[#8A691B] transition-colors"
              >
                Demo Kepala Sekolah
              </button>
            </div>
            <p className="text-[11px] text-slate-500 mt-2.5 leading-relaxed">
              PIN awal kedua akun lokal adalah <strong className="text-slate-700">123</strong> dan dapat diubah kapan saja melalui menu Pengaturan.
            </p>
            </div>
          </div>
        </div>
      </div>

      <footer className="max-w-5xl w-full mx-auto mt-6 text-center text-xs text-slate-500">
        {school.name} · {school.address}, {school.city}
      </footer>
    </div>
  );
}
