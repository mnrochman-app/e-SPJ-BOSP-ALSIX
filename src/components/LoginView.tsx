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
              Sistem Pengelolaan, Verifikasi Internal, Arsip Digital, dan Pencetakan Otomatis Dokumen Pertanggungjawaban Dana BOSP secara daring (sinkronisasi online) maupun luring.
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
              <span className="font-medium text-white text-right">Online (Cloud) & Lokal (Offline)</span>
            </div>
          </div>
        </div>

        {/* Right Login Form Panel */}
        <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-5">
            <h2 className="text-xl font-semibold text-slate-900">
              Masuk Ruang Kerja
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Pilih masuk dengan Google untuk sinkronisasi online antar-perangkat, atau gunakan akun lokal di bawah.
            </p>
          </div>

          <div className="mb-5">
            <button
              type="button"
              onClick={() => void signInCloud()}
              disabled={cloudStatus === 'connecting'}
              className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-lg border-2 border-[#065F46] bg-emerald-50/80 hover:bg-emerald-100/80 text-sm font-semibold text-[#065F46] transition-colors disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>
                {cloudStatus === 'connecting'
                  ? 'Menghubungkan ke Google...'
                  : 'Masuk dengan Google (Sinkronisasi Online)'}
              </span>
              <Cloud className="w-4 h-4 shrink-0" />
            </button>
            <p className="text-[11px] text-slate-500 mt-1.5 leading-snug text-center">
              Gunakan akun Google admin (<strong>mnrochman@gmail.com</strong>) atau akun tim yang disetujui.
            </p>
          </div>

          <div className="relative mb-5">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-white px-3 text-[11px] font-medium text-slate-500">
                atau masuk dengan akun lokal (offline)
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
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

          <div className="mt-5 pt-4 border-t border-slate-200">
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

      <footer className="max-w-5xl w-full mx-auto mt-6 text-center text-xs text-slate-500">
        {school.name} · {school.address}, {school.city}
      </footer>
    </div>
  );
}
