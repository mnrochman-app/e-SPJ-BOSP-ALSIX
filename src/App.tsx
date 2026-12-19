import { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { Layout } from './components/Layout';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import { ArchiveView } from './components/ArchiveView';
import { MasterDataView } from './components/MasterDataView';
import { SettingsView } from './components/SettingsView';
import { TransactionWizardModal } from './components/TransactionWizardModal';
import { ImportModal } from './components/ImportModal';
import { SpjPrintPreview } from './components/SpjPrintPreview';
import type { Transaction } from './types/spj';

type PrintState =
  | { mode: 'bundle'; tx: Transaction }
  | { mode: 'sptjm'; txs: Transaction[]; label: string; year: number }
  | null;

function AppContent() {
  const {
    ready,
    session,
    activeNav,
    setActiveNav,
    addTransaction,
    addTransactionsBulk,
    updateTransaction,
    notify,
  } = useApp();

  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [printState, setPrintState] = useState<PrintState>(null);
  const [reviewTx, setReviewTx] = useState<Transaction | null>(null);

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 rounded-full border-2 border-[#065F46] border-t-transparent animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">
            Menyiapkan e-SPJ BOSP ALSIX...
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginView />;
  }

  const openNewTx = () => {
    setEditingTx(null);
    setWizardOpen(true);
  };

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setWizardOpen(true);
  };

  const handleWizardSaved = (tx: Transaction) => {
    if (editingTx) {
      updateTransaction(tx);
      notify(
        tx.status === 'menunggu'
          ? 'Transaksi diperbarui & diajukan ke Kepala Sekolah.'
          : 'Transaksi berhasil diperbarui.',
        'success'
      );
    } else {
      addTransaction(tx);
      notify(
        tx.status === 'menunggu'
          ? 'Transaksi baru disimpan & diajukan ke Kepala Sekolah.'
          : 'Transaksi baru berhasil disimpan sebagai Draft.',
        'success'
      );
    }
    setWizardOpen(false);
    setEditingTx(null);
  };

  const handleImported = (txs: Transaction[]) => {
    addTransactionsBulk(txs);
    setImportOpen(false);
    setActiveNav('transactions');
    notify(`${txs.length} transaksi berhasil diimpor sebagai Draft.`, 'success');
  };

  const handleInspectFromDashboard = (tx: Transaction) => {
    setReviewTx(tx);
    setActiveNav('transactions');
  };

  return (
    <>
      <Layout>
        {activeNav === 'dashboard' && (
          <DashboardView
            onNewTransaction={openNewTx}
            onOpenPrint={(tx) => setPrintState({ mode: 'bundle', tx })}
            onInspectTransaction={handleInspectFromDashboard}
          />
        )}

        {activeNav === 'transactions' && (
          <TransactionsView
            onNew={openNewTx}
            onEdit={openEditTx}
            onOpenPrint={(tx) => setPrintState({ mode: 'bundle', tx })}
            onOpenImport={() => setImportOpen(true)}
            initialReviewTx={reviewTx}
            onClearInitialReview={() => setReviewTx(null)}
          />
        )}

        {activeNav === 'archive' && (
          <ArchiveView
            onOpenPrintBundle={(tx) => setPrintState({ mode: 'bundle', tx })}
            onOpenSptjm={(txs, label, year) =>
              setPrintState({ mode: 'sptjm', txs, label, year })
            }
          />
        )}

        {activeNav === 'master' && <MasterDataView />}

        {activeNav === 'settings' && <SettingsView />}
      </Layout>

      {wizardOpen && (
        <TransactionWizardModal
          initialTx={editingTx}
          onClose={() => {
            setWizardOpen(false);
            setEditingTx(null);
          }}
          onSaved={handleWizardSaved}
        />
      )}

      {importOpen && (
        <ImportModal
          onClose={() => setImportOpen(false)}
          onImport={handleImported}
        />
      )}

      {printState && printState.mode === 'bundle' && (
        <SpjPrintPreview
          mode="bundle"
          transaction={printState.tx}
          onClose={() => setPrintState(null)}
        />
      )}

      {printState && printState.mode === 'sptjm' && (
        <SpjPrintPreview
          mode="sptjm"
          sptjmTransactions={printState.txs}
          sptjmPeriodLabel={printState.label}
          sptjmYear={printState.year}
          onClose={() => setPrintState(null)}
        />
      )}
    </>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
