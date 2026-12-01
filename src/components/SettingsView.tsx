import React, {useState} from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Download,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {EncryptedVaultEnvelope} from '../types/finance';
import {AndroidCodeView} from './AndroidCodeView';
import {PWAInstallButton} from './PWAInstallButton';

interface SettingsViewProps {
  envelope: EncryptedVaultEnvelope | null;
  isSampleData: boolean;
  onUpdatePassphrase: (newPassphrase: string) => Promise<void>;
  onLockVault: () => void;
  onRestoreBackup: (jsonText: string, passphrase: string) => Promise<void>;
  onClearAllData: () => Promise<void>;
  onLoadSampleData: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  envelope,
  isSampleData,
  onUpdatePassphrase,
  onLockVault,
  onRestoreBackup,
  onClearAllData,
  onLoadSampleData,
}) => {
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [restoreJson, setRestoreJson] = useState('');
  const [restorePin, setRestorePin] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showDeveloperDrawer, setShowDeveloperDrawer] = useState(false);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (newPin.trim().length < 4) {
      setError('Please enter at least 4 characters for your App Lock PIN.');
      return;
    }
    if (newPin !== confirmPin) {
      setError('PINs do not match.');
      return;
    }
    setIsWorking(true);
    try {
      await onUpdatePassphrase(newPin.trim());
      setNewPin('');
      setConfirmPin('');
      setNotice('App Lock PIN updated. Your data is encrypted on this device.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update PIN.');
    } finally {
      setIsWorking(false);
    }
  };

  const handleExportBackup = () => {
    if (!envelope) return;
    const blob = new Blob([JSON.stringify(envelope, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rupeeos-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestorePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setRestoreJson(String(reader.result || ''));
    reader.readAsText(file);
  };

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!restoreJson || !restorePin.trim()) {
      setError('Choose a backup file and enter its PIN.');
      return;
    }
    setIsWorking(true);
    try {
      await onRestoreBackup(restoreJson, restorePin.trim());
      setRestoreJson('');
      setRestorePin('');
      setNotice('Backup restored cleanly.');
    } catch {
      setError('Incorrect PIN or invalid backup file.');
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">
          Privacy &amp; App Settings
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Manage your app lock, backups, and stored data. Everything stays
          encrypted on this device.
        </p>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-900 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {/* 1. Data Management (Clear All Data prominent & simple) */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Your Data on This Device
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {isSampleData
                ? 'Currently showing sample preview data.'
                : 'Your personal accounts and imported statements are saved privately in your browser.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isSampleData && (
              <button
                type="button"
                onClick={async () => {
                  await onLoadSampleData();
                  setNotice('Loaded sample data preview.');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px]"
              >
                <Sparkles className="w-3.5 h-3.5 text-slate-500" />
                <span>Load Sample Data</span>
              </button>
            )}

            {confirmClear ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-2 text-xs text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onClearAllData();
                    setConfirmClear(false);
                    setNotice('All data cleared. Dashboard is now empty.');
                  }}
                  className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-500 min-h-[40px]"
                >
                  Yes, Clear Everything
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 min-h-[40px]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All Data</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. App Lock & Backup Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        <form
          onSubmit={handleSavePin}
          className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-slate-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                App Lock PIN
              </h3>
            </div>
            <button
              type="button"
              onClick={onLockVault}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock Now</span>
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Protect your balances with a PIN or passphrase. All records are
            encrypted automatically on-device.
          </p>

          <div className="space-y-3">
            <input
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="New PIN or passphrase"
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none min-h-[42px]"
            />
            <input
              type="password"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              placeholder="Confirm PIN"
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none min-h-[42px]"
            />
          </div>

          <button
            type="submit"
            disabled={isWorking}
            className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors min-h-[44px]"
          >
            {isWorking ? 'Saving...' : 'Save App Lock PIN'}
          </button>
        </form>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Encrypted Backup
              </h3>
            </div>
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Backup</span>
            </button>
          </div>

          <form onSubmit={handleRestoreSubmit} className="space-y-3">
            <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs text-slate-600 cursor-pointer hover:bg-slate-100">
              <Upload className="w-4 h-4 text-slate-500" />
              <span>
                {restoreJson
                  ? 'Backup file selected'
                  : 'Restore from a saved backup file'}
              </span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleRestorePick}
                className="hidden"
              />
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                value={restorePin}
                onChange={(e) => setRestorePin(e.target.value)}
                placeholder="Backup PIN"
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isWorking || !restoreJson}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                Restore
              </button>
            </div>
          </form>

          <div className="pt-2">
            <PWAInstallButton />
          </div>
        </div>
      </div>

      {/* 3. Collapsible Android Studio Developer Export (kept out of the way of regular users) */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowDeveloperDrawer((prev) => !prev)}
          className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <Code2 className="w-4 h-4 text-slate-600" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Android Studio Kotlin &amp; Jetpack Compose Source
              </p>
              <p className="text-xs text-slate-500">
                Optional developer export for building the native Android APK
              </p>
            </div>
          </div>
          {showDeveloperDrawer ? (
            <ChevronUp className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          )}
        </button>

        {showDeveloperDrawer && (
          <div className="p-6 border-t border-slate-200">
            <AndroidCodeView />
          </div>
        )}
      </div>
    </div>
  );
};
