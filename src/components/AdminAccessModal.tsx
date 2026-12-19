import React, { useEffect, useState } from 'react';
import { Button } from './Button';
import { Lock, X, AlertCircle } from 'lucide-react';
import { dbService } from '../services/dbService';

interface AdminAccessModalProps {
  onSuccess: () => void;
  onClose: () => void;
}

export const AdminAccessModal: React.FC<AdminAccessModalProps> = ({ onSuccess, onClose }) => {
  const [accessKey, setAccessKey] = useState('');
  const [confirmKey, setConfirmKey] = useState('');
  const [setupRequired, setSetupRequired] = useState<boolean>(false);
  const [checkingStatus, setCheckingStatus] = useState<boolean>(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // Always invalidate any previous admin session so password is required on every entry
    Promise.all([dbService.logoutAdminServer(), dbService.getAdminAuthStatus()])
      .then(([, status]) => {
        if (active) {
          setSetupRequired(status.setupRequired);
        }
      })
      .finally(() => {
        if (active) setCheckingStatus(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = accessKey.trim();
    if (!trimmed) return;

    if (setupRequired) {
      if (trimmed.length < 6) {
        setError('Admin password must be at least 6 characters.');
        return;
      }
      if (trimmed !== confirmKey.trim()) {
        setError('Passwords do not match.');
        return;
      }
    }

    setLoading(true);
    setError(null);

    try {
      const result = setupRequired
        ? await dbService.claimAdminPasswordServer(trimmed)
        : await dbService.verifyAdminKeyServer(trimmed);

      if (result.ok) {
        setAccessKey('');
        setConfirmKey('');
        onSuccess();
      } else {
        if (result.setupRequired) {
          setSetupRequired(true);
        }
        setError(result.error || 'Invalid Admin password.');
      }
    } catch {
      setError('Unable to reach verification server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-sm surface-card-highlight rounded-3xl p-7 text-center animate-page-enter">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="morph-btn morph-secondary absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-[#E9D5FF] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mx-auto w-12 h-12 rounded-2xl bg-[#9333EA]/15 border border-[#C084FC]/30 flex items-center justify-center mb-4 text-[#C084FC]">
          <Lock className="w-5 h-5" />
        </div>

        <h2 className="font-display text-lg font-bold text-[#F8F7FC]">
          {setupRequired ? 'Set Admin Password' : 'Admin Access'}
        </h2>
        <p className="text-xs text-[#9892B8] mt-1 mb-6">
          {checkingStatus
            ? 'Checking security configuration...'
            : setupRequired
              ? 'First-run setup: create a private Admin password (min 6 characters) to protect the console.'
              : 'Enter your private Admin password to open the management console.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          <div>
            <label htmlFor="admin-key-input" className="sr-only">
              Admin Password
            </label>
            <input
              id="admin-key-input"
              type="password"
              placeholder={setupRequired ? 'Create Admin Password' : 'Enter Admin Password'}
              value={accessKey}
              onChange={(e) => setAccessKey(e.target.value)}
              autoComplete="off"
              autoFocus
              required
              disabled={checkingStatus}
              className="w-full surface-inset rounded-xl px-4 py-3 text-sm text-[#F8F7FC] placeholder-[#76709A] focus:outline-none focus:border-[#C084FC]/60 transition-colors"
            />
          </div>

          {setupRequired && (
            <div>
              <label htmlFor="admin-key-confirm" className="sr-only">
                Confirm Admin Password
              </label>
              <input
                id="admin-key-confirm"
                type="password"
                placeholder="Confirm Admin Password"
                value={confirmKey}
                onChange={(e) => setConfirmKey(e.target.value)}
                autoComplete="off"
                required
                disabled={checkingStatus}
                className="w-full surface-inset rounded-xl px-4 py-3 text-sm text-[#F8F7FC] placeholder-[#76709A] focus:outline-none focus:border-[#C084FC]/60 transition-colors"
              />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 text-xs text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <Button
            variant="purple"
            size="md"
            type="submit"
            disabled={loading || checkingStatus}
            className="w-full"
          >
            {loading
              ? 'Verifying...'
              : setupRequired
                ? 'Save Password & Unlock'
                : 'Unlock Admin Panel'}
          </Button>
        </form>
      </div>
    </div>
  );
};
