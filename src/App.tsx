import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Landmark, Loader2 } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { FinanceProvider } from './context/FinanceContext';
import { LoginView } from './components/auth/LoginView';
import { Header } from './components/layout/Header';
import { MobileNav } from './components/layout/MobileNav';
import { HomeDashboard } from './components/dashboard/HomeDashboard';
import { MovementType, ImputationType, Transaction } from './types/finance';
import { PwaProvider } from './context/PwaContext';
import { PwaInstallBanner } from './components/pwa/PwaInstallBanner';
import { PwaStatusToasts } from './components/pwa/PwaStatusToasts';

// Lazy-loaded secondary tabs and heavy modals for fast initial bundle load
const TransactionList = lazy(() =>
  import('./components/transactions/TransactionList').then(m => ({ default: m.TransactionList }))
);
const CreditCardsView = lazy(() =>
  import('./components/cards/CreditCardsView').then(m => ({ default: m.CreditCardsView }))
);
const ReportsView = lazy(() =>
  import('./components/reports/ReportsView').then(m => ({ default: m.ReportsView }))
);
const ConfigView = lazy(() =>
  import('./components/config/ConfigView').then(m => ({ default: m.ConfigView }))
);
const InvestmentsView = lazy(() =>
  import('./components/investments/InvestmentsView').then(m => ({ default: m.InvestmentsView }))
);
const FuelView = lazy(() =>
  import('./components/fuel/FuelView').then(m => ({ default: m.FuelView }))
);
const ActionWheel = lazy(() =>
  import('./components/radial/ActionWheel').then(m => ({ default: m.ActionWheel }))
);
const TransactionModal = lazy(() =>
  import('./components/transactions/TransactionModal').then(m => ({ default: m.TransactionModal }))
);

function ViewFallback() {
  return (
    <div className="w-full py-20 flex flex-col items-center justify-center text-slate-400">
      <Loader2 className="w-6 h-6 text-indigo-500 animate-spin mb-2" />
      <span className="text-xs font-medium">Cargando vista...</span>
    </div>
  );
}

function MainLayout() {
  const [currentTab, setCurrentTab] = useState<string>('home');
  const [isWheelOpen, setIsWheelOpen] = useState<boolean>(false);
  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState<boolean>(false);
  
  // Transaction modal presets
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [prefillDraft, setPrefillDraft] = useState<Partial<Transaction> | null>(null);
  const [presetMovementType, setPresetMovementType] = useState<MovementType>('egreso');
  const [presetImputationType, setPresetImputationType] = useState<ImputationType>('tarjeta_debito');

  // PWA shortcut navigation support
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (tabParam && ['home', 'movimientos', 'tarjetas', 'reportes', 'config', 'cuentas', 'inversiones', 'combustible'].includes(tabParam)) {
      setCurrentTab(tabParam);
    }
    const actionParam = params.get('action');
    if (actionParam === 'new_tx') {
      setIsTransactionModalOpen(true);
    }
  }, []);

  // Triggered when an item on the Action Wheel is chosen
  const handleSelectWheelAction = (movementType: MovementType, imputationType?: ImputationType) => {
    setEditingTransaction(null);
    setPrefillDraft(null);
    setPresetMovementType(movementType);
    if (imputationType) setPresetImputationType(imputationType);
    setIsTransactionModalOpen(true);
  };

  // Open modal directly for new transaction
  const handleOpenNewTransaction = (type: MovementType = 'egreso', impType: ImputationType = 'tarjeta_debito') => {
    setEditingTransaction(null);
    setPrefillDraft(null);
    setPresetMovementType(type);
    setPresetImputationType(impType);
    setIsTransactionModalOpen(true);
  };

  // Open modal prefilled from bank statement reconciliation
  const handleOpenPrefilledTransaction = (draft: Partial<Transaction>) => {
    setEditingTransaction(null);
    setPrefillDraft(draft);
    if (draft.movementType) setPresetMovementType(draft.movementType);
    if (draft.tipoImputacion) setPresetImputationType(draft.tipoImputacion);
    setIsTransactionModalOpen(true);
  };

  // Edit existing transaction
  const handleEditTransaction = (tx: Transaction) => {
    setEditingTransaction(tx);
    setPrefillDraft(null);
    setPresetMovementType(tx.movementType);
    if (tx.tipoImputacion) setPresetImputationType(tx.tipoImputacion);
    setIsTransactionModalOpen(true);
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased selection:bg-indigo-500 selection:text-white">
      {/* Top Header */}
      <Header
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenWheel={() => setIsWheelOpen(true)}
      />

      {/* Main Content Area with safe scrolling padding */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-7 pb-24 md:pb-10 overflow-x-hidden">
        {currentTab === 'home' && (
          <HomeDashboard
            onOpenWheel={() => setIsWheelOpen(true)}
            onNavigateToTab={setCurrentTab}
            onEditTransaction={handleEditTransaction}
            onOpenPrefilledTransaction={handleOpenPrefilledTransaction}
          />
        )}

        {currentTab !== 'home' && (
          <Suspense fallback={<ViewFallback />}>
            {currentTab === 'movimientos' && (
              <TransactionList
                onOpenNewTransaction={() => handleOpenNewTransaction('egreso', 'tarjeta_debito')}
                onEditTransaction={handleEditTransaction}
              />
            )}

            {currentTab === 'tarjetas' && (
              <CreditCardsView
                onOpenNewTransaction={(type) => handleOpenNewTransaction(type || 'credito_compra')}
                onEditTransaction={handleEditTransaction}
              />
            )}

            {currentTab === 'reportes' && (
              <ReportsView onEditTransaction={handleEditTransaction} />
            )}

            {currentTab === 'inversiones' && (
              <InvestmentsView />
            )}

            {currentTab === 'combustible' && (
              <FuelView />
            )}

            {(currentTab === 'config' || currentTab === 'cuentas') && (
              <ConfigView />
            )}
          </Suspense>
        )}
      </main>

      {/* Mobile Navigation Bar */}
      <MobileNav
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenWheel={() => setIsWheelOpen(true)}
      />

      {/* Modern Radial "Ruleta de Registros" */}
      {isWheelOpen && (
        <Suspense fallback={null}>
          <ActionWheel
            isOpen={isWheelOpen}
            onClose={() => setIsWheelOpen(false)}
            onSelectAction={handleSelectWheelAction}
            onSelectInvestments={() => setCurrentTab('inversiones')}
            onSelectFuel={() => setCurrentTab('combustible')}
            onNavigateTab={setCurrentTab}
          />
        </Suspense>
      )}

      {/* Transaction Create / Edit Modal */}
      {isTransactionModalOpen && (
        <Suspense fallback={null}>
          <TransactionModal
            isOpen={isTransactionModalOpen}
            onClose={() => {
              setIsTransactionModalOpen(false);
              setEditingTransaction(null);
              setPrefillDraft(null);
            }}
            editTransaction={editingTransaction}
            prefillDraft={prefillDraft}
            initialMovementType={presetMovementType}
            initialImputationType={presetImputationType}
          />
        </Suspense>
      )}
    </div>
  );
}

function AppContent() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-xl shadow-indigo-600/30 mb-3 animate-pulse">
          <Landmark className="w-7 h-7 text-white" />
        </div>
        <p className="text-xs font-semibold text-slate-400">Cargando RVPBGT...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <PwaStatusToasts />
        <PwaInstallBanner />
        <LoginView />
      </>
    );
  }

  return (
    <FinanceProvider>
      <PwaStatusToasts />
      <PwaInstallBanner />
      <MainLayout />
    </FinanceProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <PwaProvider>
            <AppContent />
          </PwaProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
