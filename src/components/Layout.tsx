import React, { useState } from 'react';
import {
  LayoutDashboard,
  FileSpreadsheet,
  Archive,
  Users,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  HardDrive,
  RefreshCw,
  Cloud,
  CloudOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ActiveNav } from '../types/spj';

const NAV_ITEMS: Array<{
  id: ActiveNav;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard Eksekutif', shortLabel: 'Dashboard', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transaksi SPJ', shortLabel: 'Transaksi', icon: FileSpreadsheet },
  { id: 'archive', label: 'Arsip & Rekapitulasi', shortLabel: 'Arsip', icon: Archive },
  { id: 'master', label: 'Rekanan & GTK', shortLabel: 'Master Data', icon: Users },
  { id: 'settings', label: 'Pengaturan Sistem', shortLabel: 'Pengaturan', icon: Settings },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    db,
    activeNav,
    setActiveNav,
    activeYear,
    setActiveYear,
    saveStatus,
    storageEngine,
    session,
    logout,
    switchRole,
    cloudUser,
    cloudStatus,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeItem = NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0];
  const years = db.settings.availableYears;
  const pendingCount = db.transactions.filter(
    (t) => t.fiscalYear === activeYear && (t.status === 'menunggu' || t.status === 'revisi')
  ).length;

  const handleNav = (id: ActiveNav) => {
    setActiveNav(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen bg-white border-r border-slate-200 flex flex-col transition-all duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'w-[76px]' : 'w-[252px]'}`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={db.settings.school.logoLeftDataUrl}
              alt="Logo Yayasan"
              className="w-8 h-8 rounded-full object-contain shrink-0"
            />
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#065F46] tracking-tight truncate leading-tight">
                  e-SPJ BOSP ALSIX
                </div>
                <div className="text-[11px] text-slate-500 truncate leading-tight">
                  SMPIA 6 Bekasi
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Tutup menu navigasi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Menu Utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#065F46] text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                } ${collapsed ? 'justify-center' : 'justify-between'}`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      isActive ? 'text-white' : 'text-slate-500'
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.shortLabel}</span>}
                </span>
                {!collapsed && item.id === 'transactions' && pendingCount > 0 && (
                  <span
                    className={`text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#FBF6EA] text-[#8A691B]'
                    }`}
                  >
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-2 shrink-0">
          {session && !collapsed && (
            <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500 font-medium">
                {session.role === 'kepsek' ? 'Kepala Sekolah (Approver)' : 'Bendahara BOSP (Admin)'}
              </div>
              <div className="text-xs font-semibold text-slate-900 truncate mt-0.5">
                {session.displayName}
              </div>
              <button
                type="button"
                onClick={() =>
                  switchRole(session.role === 'kepsek' ? 'bendahara' : 'kepsek')
                }
                className="mt-2 w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-medium text-slate-700 transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                Ganti ke {session.role === 'kepsek' ? 'Bendahara' : 'Kepsek'}
              </button>
            </div>
          )}

          <div className={`flex items-center gap-2 ${collapsed ? 'flex-col' : ''}`}>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden lg:flex items-center justify-center gap-2 flex-1 py-2 px-2.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-medium transition-colors"
              aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
              title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <>
                  <PanelLeftClose className="w-4 h-4" />
                  <span>Ciutkan</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={logout}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-700 hover:bg-rose-50 hover:border-rose-200 text-xs font-medium transition-colors ${
                collapsed ? 'w-full' : ''
              }`}
              aria-label="Keluar"
              title="Keluar"
            >
              <LogOut className="w-4 h-4" />
              {!collapsed && <span>Keluar</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Top Bar */}
        <header className="no-print sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
              {activeItem.label}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveNav('settings')}
              className="hidden sm:flex items-center gap-1.5 text-xs text-slate-600 hover:text-[#065F46] whitespace-nowrap transition-colors"
              title={
                cloudUser
                  ? `Akun Google: ${cloudUser.email}`
                  : `Penyimpanan offline menggunakan ${storageEngine === 'indexeddb' ? 'IndexedDB' : 'localStorage'}`
              }
            >
              {cloudUser ? (
                <>
                  {cloudStatus === 'error' ? (
                    <CloudOff className="w-3.5 h-3.5 text-rose-600" />
                  ) : (
                    <Cloud className="w-3.5 h-3.5 text-[#065F46]" />
                  )}
                  <span>
                    {cloudStatus === 'synced'
                      ? 'Cloud tersinkron'
                      : cloudStatus === 'syncing' || cloudStatus === 'connecting'
                        ? 'Menyinkronkan...'
                        : cloudStatus === 'needs_upload'
                          ? 'Unggah ke Cloud'
                          : cloudStatus === 'pending_approval'
                            ? 'Menunggu izin'
                            : 'Gangguan Cloud'}
                  </span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5 text-[#065F46]" />
                  <span>
                    {saveStatus === 'saving'
                      ? 'Menyimpan...'
                      : saveStatus === 'error'
                        ? 'Gagal simpan'
                        : 'Tersimpan lokal'}
                  </span>
                </>
              )}
            </button>

            <div className="flex items-center gap-1.5">
              <label htmlFor="fiscal-year-select" className="sr-only">
                Pilih Tahun Anggaran
              </label>
              <select
                id="fiscal-year-select"
                value={activeYear}
                onChange={(e) => setActiveYear(Number(e.target.value))}
                className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#065F46]/25 focus:border-[#065F46]"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    TA {y}
                  </option>
                ))}
              </select>
            </div>

            {session && (
              <div className="hidden md:flex items-center gap-2 pl-3 border-l border-slate-200 text-xs">
                <span className="font-semibold text-slate-900 whitespace-nowrap">
                  {session.role === 'kepsek' ? 'Kepala Sekolah' : 'Bendahara BOSP'}
                </span>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
