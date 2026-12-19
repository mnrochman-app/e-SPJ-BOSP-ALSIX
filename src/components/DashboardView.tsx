import { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Wallet,
  TrendingUp,
  PiggyBank,
  FileText,
  ArrowRight,
  Plus,
  Printer,
  CheckCircle2,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Transaction } from '../types/spj';
import {
  BULAN_INDO,
  STATUS_LABELS,
  calculateCompleteness,
  calculateReadinessIndex,
  formatRupiah,
  formatTanggalIndo,
  getMonthIndexFromDate,
  getTransactionFinancials,
} from '../utils/spjLogic';

interface DashboardViewProps {
  onNewTransaction: () => void;
  onOpenPrint: (tx: Transaction) => void;
  onInspectTransaction: (tx: Transaction) => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  'Belanja Pegawai': '#065F46',
  'Belanja Barang & Jasa': '#C8A045',
  'Belanja Modal': '#0E7490',
};

export function DashboardView({
  onNewTransaction,
  onOpenPrint,
  onInspectTransaction,
}: DashboardViewProps) {
  const { db, activeYear, setActiveNav, session } = useApp();

  const yearTransactions = useMemo(
    () => db.transactions.filter((t) => t.fiscalYear === activeYear),
    [db.transactions, activeYear]
  );

  const budget = db.settings.budgetByYear[activeYear] || {
    reguler: 185000000,
    kinerja: 45000000,
  };
  const totalPagu = budget.reguler + budget.kinerja;

  const stats = useMemo(() => {
    let realisasi = 0;
    let draft = 0;
    let menunggu = 0;
    let revisi = 0;
    let disetujui = 0;
    let tahap1 = 0;
    let tahap2 = 0;
    let reguler = 0;
    let kinerja = 0;
    const catMap: Record<string, number> = {
      'Belanja Pegawai': 0,
      'Belanja Barang & Jasa': 0,
      'Belanja Modal': 0,
    };

    const monthly = BULAN_INDO.map((name) => ({
      bulan: name.slice(0, 3),
      fullBulan: name,
      nominal: 0,
    }));

    yearTransactions.forEach((tx) => {
      const fin = getTransactionFinancials(tx);
      realisasi += fin.bruto;
      if (tx.status === 'draft') draft += 1;
      else if (tx.status === 'menunggu') menunggu += 1;
      else if (tx.status === 'revisi') revisi += 1;
      else if (tx.status === 'disetujui') disetujui += 1;

      if (tx.tahap === 1) tahap1 += fin.bruto;
      else tahap2 += fin.bruto;

      if (tx.fundingSource === 'BOSP Reguler') reguler += fin.bruto;
      else kinerja += fin.bruto;

      catMap[tx.category] = (catMap[tx.category] || 0) + fin.bruto;

      const mIdx = getMonthIndexFromDate(tx.date);
      if (monthly[mIdx]) monthly[mIdx].nominal += fin.bruto;
    });

    const sisa = Math.max(0, totalPagu - realisasi);
    const serapanPct = totalPagu > 0 ? Math.round((realisasi / totalPagu) * 100) : 0;

    const categoryData = Object.entries(catMap).map(([name, value]) => ({
      name,
      value,
    }));

    return {
      realisasi,
      sisa,
      serapanPct,
      draft,
      menunggu,
      revisi,
      disetujui,
      tahap1,
      tahap2,
      reguler,
      kinerja,
      monthly,
      categoryData,
    };
  }, [yearTransactions, totalPagu]);

  const readiness = useMemo(
    () => calculateReadinessIndex(yearTransactions),
    [yearTransactions]
  );

  const actionQueue = useMemo(() => {
    return yearTransactions
      .filter((tx) => {
        const comp = calculateCompleteness(tx);
        return tx.status !== 'disetujui' || comp.percent < 100;
      })
      .sort((a, b) => {
        const priority: Record<Transaction['status'], number> = {
          menunggu: 0,
          revisi: 1,
          draft: 2,
          disetujui: 3,
        };
        return priority[a.status] - priority[b.status];
      })
      .slice(0, 6);
  }, [yearTransactions]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 font-medium">
            {db.settings.school.name} · NPSN {db.settings.school.npsn}
          </p>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
            Ringkasan Dana BOSP Tahun Anggaran {activeYear}
          </h2>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveNav('archive')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors whitespace-nowrap"
          >
            Rekap & SPTJM
          </button>
          <button
            type="button"
            onClick={onNewTransaction}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Transaksi
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-medium">Total Pagu BOSP</span>
            <Wallet className="w-4 h-4 text-[#065F46]" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(totalPagu)}
          </div>
          <div className="text-xs text-slate-500 mt-2 tabular-nums space-y-0.5">
            <div>Reguler: {formatRupiah(budget.reguler)}</div>
            <div>Kinerja: {formatRupiah(budget.kinerja)}</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-medium">Total Realisasi Belanja</span>
            <TrendingUp className="w-4 h-4 text-[#047857]" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(stats.realisasi)}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#065F46] rounded-full"
                style={{ width: `${Math.min(100, stats.serapanPct)}%` }}
              />
            </div>
            <span className="text-xs font-semibold text-[#065F46] tabular-nums">
              {stats.serapanPct}%
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-medium">Sisa Saldo Anggaran</span>
            <PiggyBank className="w-4 h-4 text-[#C8A045]" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(stats.sisa)}
          </div>
          <div className="text-xs text-slate-500 mt-2 tabular-nums">
            {100 - Math.min(100, stats.serapanPct)}% pagu belum terealisasi
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-medium">Jumlah Transaksi</span>
            <FileText className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {yearTransactions.length} Berkas
          </div>
          <div className="text-xs text-slate-600 mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
            <span>{stats.draft} Draft</span>
            <span aria-hidden="true">·</span>
            <span>{stats.menunggu} Menunggu</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-700 font-medium">{stats.revisi} Revisi</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#065F46] font-medium">{stats.disetujui} Disetujui</span>
          </div>
        </div>
      </div>

      {/* Readiness Index + Stage & Funding Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Indeks Kesiapan SPJ
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Gabungan kelengkapan berkas fisik, bukti pajak, foto dokumentasi, dan persetujuan Kepala Sekolah.
              </p>
            </div>
            <div className="text-3xl font-bold text-[#065F46] tabular-nums">
              {readiness.index}%
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { label: 'Kelengkapan Berkas SPJ', val: readiness.berkas, color: '#065F46' },
              { label: 'Kepatuhan Bukti Pajak', val: readiness.pajak, color: '#047857' },
              { label: 'Dokumentasi Foto Kegiatan', val: readiness.foto, color: '#C8A045' },
              { label: 'Persetujuan Kepala Sekolah', val: readiness.approval, color: '#0E7490' },
            ].map((row) => (
              <div key={row.label}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-600 font-medium">{row.label}</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{row.val}%</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${row.val}%`, backgroundColor: row.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Realisasi per Tahap & Sumber Dana
            </h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div>
                  <div className="font-medium text-slate-800">Tahap 1 (Jan–Jun)</div>
                  <div className="text-xs text-slate-500">Semester Genap TA {activeYear}</div>
                </div>
                <div className="font-semibold text-slate-900 tabular-nums">
                  {formatRupiah(stats.tahap1)}
                </div>
              </div>
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div>
                  <div className="font-medium text-slate-800">Tahap 2 (Jul–Des)</div>
                  <div className="text-xs text-slate-500">Semester Ganjil TA {activeYear}</div>
                </div>
                <div className="font-semibold text-slate-900 tabular-nums">
                  {formatRupiah(stats.tahap2)}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <div className="text-xs text-slate-500">BOSP Reguler</div>
                  <div className="text-sm font-bold text-[#065F46] tabular-nums mt-0.5">
                    {formatRupiah(stats.reguler)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">BOSP Kinerja</div>
                  <div className="text-sm font-bold text-[#8A691B] tabular-nums mt-0.5">
                    {formatRupiah(stats.kinerja)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Realisasi Belanja per Bulan
            </h3>
            <p className="text-xs text-slate-500">Distribusi nilai bruto transaksi sepanjang TA {activeYear}</p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.monthly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="bulan"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) =>
                    v >= 1_000_000 ? `${(v / 1_000_000).toFixed(0)}jt` : v >= 1000 ? `${v / 1000}rb` : String(v)
                  }
                />
                <Tooltip
                  formatter={(value) => [formatRupiah(Number(value ?? 0)), 'Realisasi']}
                  labelFormatter={(label) => {
                    const m = stats.monthly.find((x) => x.bulan === String(label));
                    return m ? m.fullBulan : String(label);
                  }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="nominal" fill="#065F46" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Komposisi Jenis Belanja
            </h3>
            <p className="text-xs text-slate-500">Pegawai, Barang & Jasa, serta Belanja Modal</p>
          </div>
          {stats.realisasi === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-slate-500">
              Belum ada realisasi belanja pada TA {activeYear}.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
              <div className="h-[210px] w-[210px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.categoryData.filter((d) => d.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={86}
                      paddingAngle={2}
                    >
                      {stats.categoryData
                        .filter((d) => d.value > 0)
                        .map((d) => (
                          <Cell
                            key={`cell-${d.name}`}
                            fill={CATEGORY_COLORS[d.name] || '#065F46'}
                          />
                        ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatRupiah(Number(value ?? 0))}
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 w-full space-y-3 text-xs">
                {stats.categoryData.map((d) => {
                  const pct =
                    stats.realisasi > 0 ? Math.round((d.value / stats.realisasi) * 100) : 0;
                  return (
                    <div key={d.name} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-slate-700 font-medium truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: CATEGORY_COLORS[d.name] || '#065F46' }}
                          />
                          {d.name}
                        </span>
                        <span className="font-semibold text-slate-900 tabular-nums">{pct}%</span>
                      </div>
                      <div className="text-slate-500 pl-4.5 tabular-nums">
                        {formatRupiah(d.value)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action Queue */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Transaksi Perlu Tindak Lanjut
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {session?.role === 'kepsek'
                ? 'Prioritas persetujuan Kepala Sekolah dan pemantauan revisi berkas.'
                : 'Berkas yang masih Draft, Perlu Revisi, atau belum lengkap dokumentasinya.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveNav('transactions')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#065F46] hover:text-[#047857] whitespace-nowrap"
          >
            Lihat Semua
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {actionQueue.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
            <CheckCircle2 className="w-6 h-6 text-[#065F46]" />
            <span>Seluruh transaksi TA {activeYear} sudah lengkap dan disetujui.</span>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {actionQueue.map((tx) => {
              const fin = getTransactionFinancials(tx);
              const comp = calculateCompleteness(tx);
              return (
                <div
                  key={tx.id}
                  className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-medium text-slate-700 tabular-nums">
                        {tx.receiptNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTanggalIndo(tx.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          tx.status === 'menunggu'
                            ? 'text-sky-700'
                            : tx.status === 'revisi'
                              ? 'text-amber-700'
                              : 'text-slate-600'
                        }`}
                      >
                        {tx.status === 'menunggu' && <Clock className="w-3 h-3" />}
                        {tx.status === 'revisi' && <AlertCircle className="w-3 h-3" />}
                        {STATUS_LABELS[tx.status]}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                      {tx.activityName}
                    </div>
                    {tx.status === 'revisi' && tx.revisionNote && (
                      <p className="text-xs text-amber-800 mt-1 line-clamp-1">
                        Catatan Kepsek: {tx.revisionNote}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <div className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatRupiah(fin.bruto)}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        Kelengkapan {comp.percent}%
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenPrint(tx)}
                        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#065F46] hover:border-[#065F46] transition-colors"
                        title="Pratinjau & Cetak SPJ"
                        aria-label={`Cetak SPJ ${tx.activityName}`}
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onInspectTransaction(tx)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-[#065F46] text-slate-800 hover:text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        {session?.role === 'kepsek' && tx.status === 'menunggu'
                          ? 'Verifikasi'
                          : 'Tindak Lanjut'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
