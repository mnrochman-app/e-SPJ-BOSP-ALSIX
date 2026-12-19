import { useMemo, useState } from 'react';
import { ArrowLeft, Printer, CheckSquare, Square } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { DocTemplateId, Transaction } from '../types/spj';
import { DOC_TEMPLATE_LABELS, getApplicableDocs } from '../utils/spjLogic';
import {
  TemplateBast,
  TemplateDaftarHonor,
  TemplateDokumentasi,
  TemplateInvoice,
  TemplateKuitansi,
  TemplateModelA2,
  TemplateNotaPesanan,
  TemplateSampul,
  TemplateSppd,
  TemplateSptjm,
} from './SpjDocumentTemplates';

interface SpjPrintPreviewProps {
  mode: 'bundle' | 'sptjm';
  transaction?: Transaction | null;
  sptjmTransactions?: Transaction[];
  sptjmPeriodLabel?: string;
  sptjmYear?: number;
  onClose: () => void;
}

export function SpjPrintPreview({
  mode,
  transaction,
  sptjmTransactions = [],
  sptjmPeriodLabel = 'Tahap 1',
  sptjmYear = 2027,
  onClose,
}: SpjPrintPreviewProps) {
  const { db } = useApp();
  const school = db.settings.school;

  const availableDocs = useMemo<DocTemplateId[]>(() => {
    if (mode === 'sptjm') return ['sptjm'];
    if (!transaction) return [];
    return getApplicableDocs(transaction);
  }, [mode, transaction]);

  const [selectedDocs, setSelectedDocs] = useState<Record<DocTemplateId, boolean>>(() => {
    const initial: Record<DocTemplateId, boolean> = { ...db.settings.defaultPrintDocs };
    if (mode === 'sptjm') initial.sptjm = true;
    return initial;
  });

  const [fontSizePt, setFontSizePt] = useState<number>(db.settings.printFontSizePt || 10.5);
  const [fontFamily, setFontFamily] = useState<'serif' | 'sans'>(
    db.settings.printFontFamily || 'serif'
  );

  const activeDocs = availableDocs.filter((id) => selectedDocs[id]);

  const toggleDoc = (id: DocTemplateId) => {
    setSelectedDocs((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const selectAll = () => {
    const next = { ...selectedDocs };
    availableDocs.forEach((id) => {
      next[id] = true;
    });
    setSelectedDocs(next);
  };

  const deselectAll = () => {
    const next = { ...selectedDocs };
    availableDocs.forEach((id) => {
      next[id] = false;
    });
    setSelectedDocs(next);
  };

  const handlePrintSelected = () => {
    if (activeDocs.length === 0) return;
    window.print();
  };

  const handlePrintAll = () => {
    selectAll();
    window.setTimeout(() => window.print(), 120);
  };

  const renderDoc = (docId: DocTemplateId) => {
    if (docId === 'sptjm') {
      return (
        <TemplateSptjm
          school={school}
          fiscalYear={sptjmYear}
          periodLabel={sptjmPeriodLabel}
          transactions={sptjmTransactions}
        />
      );
    }
    if (!transaction) return null;
    switch (docId) {
      case 'sampul':
        return <TemplateSampul tx={transaction} school={school} />;
      case 'kuitansi':
        return <TemplateKuitansi tx={transaction} school={school} />;
      case 'model_a2':
        return <TemplateModelA2 tx={transaction} school={school} />;
      case 'nota_pesanan':
        return <TemplateNotaPesanan tx={transaction} school={school} />;
      case 'invoice':
        return <TemplateInvoice tx={transaction} school={school} />;
      case 'bast':
        return <TemplateBast tx={transaction} school={school} />;
      case 'daftar_honor':
        return <TemplateDaftarHonor tx={transaction} school={school} />;
      case 'sppd':
        return <TemplateSppd tx={transaction} school={school} />;
      case 'dokumentasi':
        return <TemplateDokumentasi tx={transaction} school={school} />;
      default:
        return null;
    }
  };

  return (
    <div className="print-container fixed inset-0 z-[100] bg-slate-200 flex flex-col">
      {/* Top Toolbar */}
      <div className="no-print h-16 bg-white border-b border-slate-300 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali
          </button>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 truncate">
              {mode === 'sptjm'
                ? `Pratinjau SPTJM · ${sptjmPeriodLabel} TA ${sptjmYear}`
                : `Bundel SPJ · ${transaction?.receiptNumber}`}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {activeDocs.length} dari {availableDocs.length} halaman dipilih untuk dicetak (A4)
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={fontFamily}
            onChange={(e) => setFontFamily(e.target.value as 'serif' | 'sans')}
            aria-label="Jenis huruf cetak"
            className="hidden md:block px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
          >
            <option value="serif">Serif Resmi</option>
            <option value="sans">Sans Modern</option>
          </select>

          <select
            value={fontSizePt}
            onChange={(e) => setFontSizePt(Number(e.target.value))}
            aria-label="Ukuran huruf cetak"
            className="hidden sm:block px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
          >
            <option value={9.5}>9.5 pt</option>
            <option value={10}>10 pt</option>
            <option value={10.5}>10.5 pt</option>
            <option value={11}>11 pt</option>
            <option value={12}>12 pt</option>
          </select>

          <button
            type="button"
            onClick={handlePrintSelected}
            disabled={activeDocs.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#065F46] text-[#065F46] hover:bg-emerald-50 disabled:opacity-40 text-xs font-semibold whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Cetak Terpilih ({activeDocs.length})
          </button>

          {mode === 'bundle' && (
            <button
              type="button"
              onClick={handlePrintAll}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Cetak Bundel Lengkap
            </button>
          )}
        </div>
      </div>

      {/* Main Split Body */}
      <div className="flex-1 flex min-h-0">
        {/* Left Thumbnails / Page Checklist */}
        <aside className="no-print hidden lg:flex w-72 bg-white border-r border-slate-300 flex-col shrink-0">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">Daftar Dokumen</span>
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={selectAll}
                className="text-[#065F46] font-semibold hover:underline"
              >
                Semua
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={deselectAll}
                className="text-slate-500 hover:text-slate-800"
              >
                Kosongkan
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {availableDocs.map((docId, idx) => {
              const checked = Boolean(selectedDocs[docId]);
              return (
                <button
                  key={docId}
                  type="button"
                  onClick={() => toggleDoc(docId)}
                  className={`w-full flex items-start gap-2.5 p-2.5 rounded-lg border text-left transition-colors ${
                    checked
                      ? 'border-[#065F46] bg-emerald-50/60'
                      : 'border-slate-200 bg-white hover:bg-slate-50 opacity-75'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="w-4 h-4 text-[#065F46] shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Halaman {idx + 1}
                    </div>
                    <div className="text-xs font-semibold text-slate-900 leading-snug">
                      {DOC_TEMPLATE_LABELS[docId]}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* A4 Preview Scroll Area */}
        <div
          className={`flex-1 overflow-y-auto p-4 sm:p-8 print-container ${
            fontFamily === 'serif' ? 'font-doc-serif' : 'font-doc-sans'
          }`}
        >
          {activeDocs.length === 0 ? (
            <div className="no-print max-w-md mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center mt-16">
              <p className="text-sm font-semibold text-slate-800">
                Belum ada halaman dipilih
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Centang minimal satu dokumen pada panel kiri untuk ditampilkan dan dicetak.
              </p>
              <button
                type="button"
                onClick={selectAll}
                className="px-4 py-2 rounded-lg bg-[#065F46] text-white text-xs font-semibold"
              >
                Pilih Semua Dokumen
              </button>
            </div>
          ) : (
            activeDocs.map((docId) => (
              <section
                key={docId}
                className="a4-sheet"
                style={{ fontSize: `${fontSizePt}pt`, lineHeight: 1.4 }}
              >
                {renderDoc(docId)}
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
