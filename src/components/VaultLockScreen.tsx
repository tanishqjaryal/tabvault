import React, { useState } from 'react';
import { Lock, ShieldCheck, KeyRound, AlertCircle } from 'lucide-react';
import { hashPin } from '../db/database';

interface VaultLockScreenProps {
  pageName: string;
  hasPinConfigured: boolean;
  storedPinHash: string;
  onSetPinHash: (hash: string) => Promise<void>;
  onUnlocked: () => void;
}

export const VaultLockScreen: React.FC<VaultLockScreenProps> = ({
  pageName,
  hasPinConfigured,
  storedPinHash,
  onSetPinHash,
  onUnlocked
}) => {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (pin.trim().length < 4) {
      setError('PIN must be at least 4 characters.');
      return;
    }

    setBusy(true);
    try {
      const digest = await hashPin(pin);
      if (!hasPinConfigured) {
        if (pin !== confirmPin) {
          setError('PINs do not match.');
          return;
        }
        await onSetPinHash(digest);
        onUnlocked();
      } else {
        if (digest !== storedPinHash) {
          setError('Incorrect PIN. Please try again.');
          setPin('');
          return;
        }
        onUnlocked();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto mt-14 max-w-md">
      <div className="glass-card rounded-2xl p-8 text-center shadow-glass">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
          {hasPinConfigured ? <Lock className="h-7 w-7" /> : <ShieldCheck className="h-7 w-7" />}
        </div>

        <h2 className="text-lg font-bold text-primary">
          {hasPinConfigured ? `${pageName} is Locked` : `Set Up ${pageName} PIN`}
        </h2>
        <p className="mt-1.5 text-xs text-muted">
          {hasPinConfigured
            ? 'Enter your PIN to unlock this Vault page. Verified locally using Web Crypto SHA-256.'
            : 'Create a 4–8 digit PIN to protect private boards. Only a salted SHA-256 hash is stored locally.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3 text-left">
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">
              {hasPinConfigured ? 'Vault PIN' : 'New PIN (min 4 characters)'}
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                className="w-full rounded-xl border border-subtle bg-black/25 py-2 pl-9 pr-3 text-sm tracking-widest text-primary focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {!hasPinConfigured && (
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">Confirm PIN</label>
              <input
                type="password"
                inputMode="numeric"
                required
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="••••"
                className="w-full rounded-xl border border-subtle bg-black/25 px-3 py-2 text-sm tracking-widest text-primary focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-2 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors shadow-sm"
          >
            {busy ? 'Verifying...' : hasPinConfigured ? 'Unlock Vault' : 'Save PIN & Unlock'}
          </button>
        </form>
      </div>
    </div>
  );
};
