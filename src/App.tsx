import React, {useCallback, useEffect, useState} from 'react';
import {
  FileUp,
  LayoutDashboard,
  Lock,
  Plus,
  Settings,
} from 'lucide-react';
import {
  EncryptedVaultEnvelope,
  FinanceState,
  ParsedTransaction,
  SpendCategory,
  StatementImportRecord,
} from './types/finance';
import {
  createEmptyFinanceState,
  createSampleFinanceState,
  mergeParsedTransactions,
} from './data/initialFinanceState';
import {
  DEFAULT_DEVICE_PASSPHRASE,
  clearEncryptedVault,
  decryptVaultState,
  loadEncryptedEnvelope,
  saveEncryptedVault,
} from './lib/vaultCrypto';
import {DashboardView} from './components/DashboardView';
import {ImportCenterView} from './components/ImportCenterView';
import {SettingsView} from './components/SettingsView';
import {FirstRunSetup} from './components/FirstRunSetup';
import {VaultLockScreen} from './components/VaultLockScreen';
import {
  OfflineIndicator,
  PWAInstallButton,
} from './components/PWAInstallButton';

type ActiveTab = 'dashboard' | 'import' | 'settings';

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  title: string;
  icon: React.ComponentType<{className?: string}>;
}> = [
  {
    id: 'dashboard',
    label: 'Home',
    title: 'Overview',
    icon: LayoutDashboard,
  },
  {
    id: 'import',
    label: 'Import',
    title: 'Import Data',
    icon: FileUp,
  },
  {
    id: 'settings',
    label: 'Settings',
    title: 'Privacy & Settings',
    icon: Settings,
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [financeState, setFinanceState] = useState<FinanceState | null>(null);
  const [envelope, setEnvelope] = useState<EncryptedVaultEnvelope | null>(null);
  const [activePassphrase, setActivePassphrase] = useState<string>(
    DEFAULT_DEVICE_PASSPHRASE,
  );
  const [hasCustomPassphrase, setHasCustomPassphrase] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [needsFirstRunChoice, setNeedsFirstRunChoice] = useState(false);
  const [isBooting, setIsBooting] = useState(true);

  useEffect(() => {
    let mounted = true;
    const bootVault = async () => {
      const existing = loadEncryptedEnvelope();
      if (!existing) {
        if (!mounted) return;
        // First run: do NOT pre-seed dummy data; let user choose Start Fresh vs Sample
        setNeedsFirstRunChoice(true);
        setIsBooting(false);
        return;
      }

      if (!mounted) return;
      setEnvelope(existing);
      setHasCustomPassphrase(existing.hasCustomPassphrase);

      if (existing.hasCustomPassphrase) {
        setIsLocked(true);
        setIsBooting(false);
        return;
      }

      try {
        const decrypted = await decryptVaultState(
          existing,
          DEFAULT_DEVICE_PASSPHRASE,
        );
        if (!mounted) return;

        // If this came from an earlier version that auto-seeded dummy data before onboarding existed,
        // flag it clearly as sample data so the user can clear it in one tap
        if (decrypted.hasCompletedOnboarding === undefined) {
          const looksLikeLegacyDemo = decrypted.bankAccounts.some(
            (b) => b.id === 'bank_hdfc_4821',
          );
          if (looksLikeLegacyDemo) {
            setNeedsFirstRunChoice(true);
            setIsBooting(false);
            return;
          }
        }

        setFinanceState(decrypted);
        setActivePassphrase(DEFAULT_DEVICE_PASSPHRASE);
        setIsLocked(false);
      } catch {
        if (!mounted) return;
        setNeedsFirstRunChoice(true);
      } finally {
        if (mounted) setIsBooting(false);
      }
    };

    void bootVault();
    return () => {
      mounted = false;
    };
  }, []);

  const persistState = useCallback(
    async (
      nextState: FinanceState,
      passphraseOverride?: string,
      customFlagOverride?: boolean,
    ) => {
      const pwd = passphraseOverride ?? activePassphrase;
      const customFlag = customFlagOverride ?? hasCustomPassphrase;
      setFinanceState(nextState);
      const saved = await saveEncryptedVault(nextState, pwd, customFlag);
      setEnvelope(saved);
    },
    [activePassphrase, hasCustomPassphrase],
  );

  const handleStartFresh = useCallback(async () => {
    const empty = createEmptyFinanceState(true);
    setNeedsFirstRunChoice(false);
    setActiveTab('import');
    await persistState(empty, DEFAULT_DEVICE_PASSPHRASE, false);
  }, [persistState]);

  const handleStartWithSample = useCallback(async () => {
    const sample = createSampleFinanceState();
    setNeedsFirstRunChoice(false);
    setActiveTab('dashboard');
    await persistState(sample, DEFAULT_DEVICE_PASSPHRASE, false);
  }, [persistState]);

  const handleImportTransactions = useCallback(
    (incoming: ParsedTransaction[], record?: StatementImportRecord) => {
      const base = financeState ?? createEmptyFinanceState(true);
      const next = mergeParsedTransactions(
        {...base, isSampleData: false},
        incoming,
        record,
      );
      void persistState(next);
    },
    [financeState, persistState],
  );

  const handleUpdateBudget = useCallback(
    (category: SpendCategory, limit: number | null) => {
      if (!financeState) return;
      const nextBudgets = {...(financeState.categoryBudgets ?? {})};
      if (limit === null || limit <= 0) {
        delete nextBudgets[category];
      } else {
        nextBudgets[category] = limit;
      }
      void persistState({
        ...financeState,
        categoryBudgets: nextBudgets,
      });
    },
    [financeState, persistState],
  );

  const handleUpdatePassphrase = useCallback(
    async (newPassphrase: string) => {
      if (!financeState) return;
      setActivePassphrase(newPassphrase);
      setHasCustomPassphrase(true);
      await persistState(financeState, newPassphrase, true);
    },
    [financeState, persistState],
  );

  const handleLockVault = useCallback(() => {
    setFinanceState(null);
    setIsLocked(true);
  }, []);

  const handleUnlockVault = useCallback(
    async (passphrase: string) => {
      const currentEnv = envelope || loadEncryptedEnvelope();
      if (!currentEnv) return;
      const keyToTry = currentEnv.hasCustomPassphrase
        ? passphrase
        : DEFAULT_DEVICE_PASSPHRASE;
      const decrypted = await decryptVaultState(currentEnv, keyToTry);
      setFinanceState(decrypted);
      setActivePassphrase(keyToTry);
      setHasCustomPassphrase(currentEnv.hasCustomPassphrase);
      setIsLocked(false);
    },
    [envelope],
  );

  const handleRestoreBackup = useCallback(
    async (jsonText: string, passphrase: string) => {
      const parsedEnv = JSON.parse(jsonText) as EncryptedVaultEnvelope;
      const restored = await decryptVaultState(parsedEnv, passphrase);
      setActivePassphrase(passphrase);
      setHasCustomPassphrase(true);
      setNeedsFirstRunChoice(false);
      await persistState(restored, passphrase, true);
    },
    [persistState],
  );

  const handleClearAllData = useCallback(async () => {
    clearEncryptedVault();
    const empty = createEmptyFinanceState(true);
    setActivePassphrase(DEFAULT_DEVICE_PASSPHRASE);
    setHasCustomPassphrase(false);
    const saved = await saveEncryptedVault(
      empty,
      DEFAULT_DEVICE_PASSPHRASE,
      false,
    );
    setFinanceState(empty);
    setEnvelope(saved);
    setIsLocked(false);
    setNeedsFirstRunChoice(false);
  }, []);

  const handleLoadSampleData = useCallback(async () => {
    const sample = createSampleFinanceState();
    await persistState(sample);
    setActiveTab('dashboard');
  }, [persistState]);

  if (isBooting) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
        <p className="text-sm text-slate-500">Opening RupeeOS...</p>
      </div>
    );
  }

  if (needsFirstRunChoice) {
    return (
      <FirstRunSetup
        onStartFresh={() => void handleStartFresh()}
        onStartWithSample={() => void handleStartWithSample()}
      />
    );
  }

  if (isLocked && envelope) {
    return (
      <VaultLockScreen
        envelope={envelope}
        onUnlock={handleUnlockVault}
        onResetVault={handleClearAllData}
      />
    );
  }

  const currentNav =
    NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <img
              src="/icon.svg"
              alt="RupeeOS"
              className="w-7 h-7 rounded-lg shrink-0"
            />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              RupeeOS
            </span>
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap min-h-[44px] ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2.5">
          <PWAInstallButton />
          <button
            type="button"
            onClick={handleLockVault}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[40px]"
          >
            <Lock className="w-3.5 h-3.5 text-slate-500" />
            <span>Lock App</span>
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        {/* Clean 3-Zone Top Bar */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/icon.svg"
              alt="RupeeOS"
              className="w-6 h-6 rounded-md lg:hidden shrink-0"
            />
            <h1 className="font-display text-base lg:text-lg font-semibold text-slate-900 truncate">
              {currentNav.title}
            </h1>
          </div>

          <div className="hidden md:flex items-center text-xs text-slate-500">
            <span>Indian Rupee (₹) · Private on-device</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setActiveTab(activeTab === 'import' ? 'dashboard' : 'import')
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{activeTab === 'import' ? 'Overview' : 'Import'}</span>
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-24 lg:pb-12">
          {financeState && activeTab === 'dashboard' && (
            <DashboardView
              state={financeState}
              onNavigateToImport={() => setActiveTab('import')}
              onUpdateBudget={handleUpdateBudget}
              onClearAllData={handleClearAllData}
              onLoadSampleData={handleLoadSampleData}
            />
          )}

          {financeState && activeTab === 'import' && (
            <ImportCenterView
              statementHistory={financeState.statementHistory}
              onImportTransactions={handleImportTransactions}
              onGoToDashboard={() => setActiveTab('dashboard')}
            />
          )}

          {financeState && activeTab === 'settings' && (
            <SettingsView
              envelope={envelope}
              isSampleData={Boolean(financeState.isSampleData)}
              onUpdatePassphrase={handleUpdatePassphrase}
              onLockVault={handleLockVault}
              onRestoreBackup={handleRestoreBackup}
              onClearAllData={handleClearAllData}
              onLoadSampleData={handleLoadSampleData}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (3 clean tabs) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-3 h-16 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[48px] transition-colors ${
                  isActive ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium tracking-tight mt-1 whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
