import React, {useState} from 'react';
import {Lock, ShieldCheck} from 'lucide-react';
import {EncryptedVaultEnvelope} from '../types/finance';

interface VaultLockScreenProps {
  envelope: EncryptedVaultEnvelope;
  onUnlock: (passphrase: string) => Promise<void>;
  onResetVault: () => Promise<void>;
}

export const VaultLockScreen: React.FC<VaultLockScreenProps> = ({
  envelope,
  onUnlock,
  onResetVault,
}) => {
  const [passphrase, setPassphrase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsUnlocking(true);
    try {
      await onUnlock(passphrase.trim());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Incorrect PIN or passphrase. Please try again.',
      );
    } finally {
      setIsUnlocking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-7 sm:p-8">
        <div className="w-11 h-11 rounded-xl bg-slate-900 text-emerald-400 flex items-center justify-center mb-5">
          <Lock className="w-5 h-5" />
        </div>

        <h1 className="text-xl font-bold text-slate-900">RupeeOS is Locked</h1>
        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
          Your balances, cards, and imported statements are stored privately on
          this device. Enter your PIN to continue.
        </p>

        {!envelope.hasCustomPassphrase && (
          <p className="mt-3 text-xs text-slate-500 bg-slate-50 rounded-lg p-3">
            No custom PIN is set yet. Tap Unlock to open your dashboard, or set
            a PIN anytime in Settings.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {envelope.hasCustomPassphrase && (
            <div>
              <label
                htmlFor="vault-unlock-input"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                PIN or Passphrase
              </label>
              <input
                id="vault-unlock-input"
                type="password"
                autoFocus
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Enter your PIN"
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none min-h-[44px]"
              />
            </div>
          )}

          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 rounded-lg px-3 py-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isUnlocking}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors min-h-[44px]"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              {isUnlocking ? 'Unlocking...' : 'Unlock RupeeOS'}
            </span>
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Private on-device storage</span>
          {showResetConfirm ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="text-slate-500 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void onResetVault()}
                className="font-medium text-rose-700 hover:text-rose-900"
              >
                Clear &amp; Start Fresh
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="text-slate-500 hover:text-rose-700"
            >
              Forgot PIN?
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
