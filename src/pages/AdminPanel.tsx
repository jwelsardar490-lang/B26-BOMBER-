import React, { useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { UserProfile, PaymentRequest, AdminConfig, EngagementAdminSettings } from '../types';
import {
  dbService,
  DEFAULT_ADMIN_CONFIG,
  DEFAULT_ENGAGEMENT_ADMIN_SETTINGS,
} from '../services/dbService';
import { usePageLoadingEffect } from '../context/LoadingContext';
import {
  quantexService,
  QuantexKeyStatus,
  QuantexEndpointCheck,
} from '../services/quantexService';
import {
  Shield,
  Users,
  CreditCard,
  Settings,
  LogOut,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Eye,
  X,
  KeyRound,
  Activity,
  ArrowRight,
} from 'lucide-react';

interface AdminPanelProps {
  currentUser: UserProfile;
  onExitAdmin: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ currentUser, onExitAdmin }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'payments' | 'users' | 'settings'>(
    'overview'
  );
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [config, setConfig] = useState<AdminConfig>(DEFAULT_ADMIN_CONFIG);
  const [engSettings, setEngSettings] = useState<EngagementAdminSettings>(
    DEFAULT_ENGAGEMENT_ADMIN_SETTINGS
  );
  const [loading, setLoading] = useState(true);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [previewScreenshot, setPreviewScreenshot] = useState<PaymentRequest | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [qxKeyStatus, setQxKeyStatus] = useState<QuantexKeyStatus | null>(null);
  const [qxKeyInput, setQxKeyInput] = useState('');
  const [qxBusy, setQxBusy] = useState(false);
  const [qxChecks, setQxChecks] = useState<QuantexEndpointCheck[]>([]);

  useEffect(() => {
    let active = true;
    dbService.checkAdminSessionServer().then((authenticated) => {
      if (!active) return;
      if (!authenticated) {
        onExitAdmin();
        return;
      }
      loadAdminData();
      quantexService
        .getAdminKeyStatus()
        .then((st) => {
          if (active) setQxKeyStatus(st);
        })
        .catch(() => {
          if (active) setQxKeyStatus(null);
        });
    });
    return () => {
      active = false;
    };
  }, []);

  usePageLoadingEffect('admin', loading, 'Connecting to Market Data...');

  const loadAdminData = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const [allUsers, allReqs, paymentCfg, engCfg] = await Promise.all([
        dbService.getAllUsers(),
        dbService.getAllPaymentRequests(),
        dbService.getPaymentConfig(),
        dbService.getEngagementAdminSettings(),
      ]);
      setUsers(allUsers);
      setRequests(allReqs);
      setConfig(paymentCfg);
      setEngSettings(engCfg);
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Unable to load admin records.';
      if (msg.includes('Missing or insufficient permissions')) {
        msg = `Firestore Admin RBAC denied access for ${currentUser.email}. Sign in with an authorized owner Google account to manage live database records.`;
      }
      setFeedback({ type: 'error', text: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleDecision = async (req: PaymentRequest, decision: 'APPROVED' | 'REJECTED') => {
    setActionBusyId(req.id);
    setFeedback(null);
    try {
      await dbService.reviewPaymentRequest(req, decision, currentUser.email);
      setFeedback({
        type: 'success',
        text:
          decision === 'APPROVED'
            ? `Approved ${req.user_name} (${req.transaction_id}). Permanent Lifetime Premium activated.`
            : `Rejected request ${req.transaction_id}. User remains on existing plan.`,
      });
      await loadAdminData();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to process payment decision.',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await dbService.savePaymentConfig(config, currentUser.email);
      setFeedback({ type: 'success', text: 'Payment configuration updated in Firestore.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save settings.',
      });
    }
  };

  const handleSaveEngagementSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await dbService.saveEngagementAdminSettings(engSettings, currentUser.email);
      setFeedback({
        type: 'success',
        text: 'Daily Leaderboard Winner & Mystery Box settings saved.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save engagement settings.',
      });
    }
  };

  const handleSaveQuantexKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qxKeyInput.trim()) return;
    setQxBusy(true);
    setFeedback(null);
    try {
      const updated = await quantexService.saveAdminQuantexKey(qxKeyInput.trim());
      setQxKeyStatus(updated);
      setQxKeyInput('');
      setFeedback({
        type: 'success',
        text: 'QUANTEX API key verified and activated securely on the server.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to verify QUANTEX API key.',
      });
    } finally {
      setQxBusy(false);
    }
  };

  const handleClearQuantexKey = async () => {
    setQxBusy(true);
    setFeedback(null);
    try {
      const updated = await quantexService.clearAdminQuantexKey();
      setQxKeyStatus(updated);
      setQxChecks([]);
      setFeedback({
        type: 'success',
        text: 'Runtime QUANTEX API key cleared on the server.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to clear QUANTEX API key.',
      });
    } finally {
      setQxBusy(false);
    }
  };

  const handleTestQuantexEndpoints = async () => {
    setQxBusy(true);
    setFeedback(null);
    try {
      const diag = await quantexService.runAdminEndpointDiagnostics();
      setQxKeyStatus(diag.keyStatus);
      setQxChecks(diag.results);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Endpoint diagnostics failed.',
      });
    } finally {
      setQxBusy(false);
    }
  };

  const totalUsers = users.length;
  const lifetimeUserIds = new Set(
    users.filter((u) => u.lifetime_premium || u.membership_type === 'PREMIUM').map((u) => u.id)
  );
  const premiumUsers = lifetimeUserIds.size;
  const freeUsers = totalUsers - premiumUsers;
  const pendingRequests = requests.filter((r) => r.status === 'PENDING').length;
  const approvedRequests = requests.filter((r) => r.status === 'APPROVED').length;
  const rejectedRequests = requests.filter((r) => r.status === 'REJECTED').length;

  const trxFrequency = new Map<string, number>();
  for (const r of requests) {
    const key = r.transaction_id.trim().toLowerCase();
    trxFrequency.set(key, (trxFrequency.get(key) || 0) + 1);
  }

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 py-6 space-y-5 pb-20 animate-page-enter">
      {/* Screenshot Preview Modal */}
      {previewScreenshot && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="surface-card-highlight rounded-3xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-bold text-[#F8F7FC]">
                  Payment Proof · {previewScreenshot.payment_method}
                </h3>
                <p className="font-mono-tabular text-xs text-[#9892B8]">
                  TrxID: {previewScreenshot.transaction_id} · {previewScreenshot.amount}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewScreenshot(null)}
                aria-label="Close preview"
                className="morph-btn morph-secondary w-9 h-9 rounded-full flex items-center justify-center text-[#E9D5FF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="surface-inset rounded-2xl overflow-hidden max-h-[65vh] flex items-center justify-center">
              <img
                src={previewScreenshot.screenshot_url}
                alt={`Receipt for ${previewScreenshot.transaction_id}`}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* Admin Top Header */}
      <header className="surface-card-highlight rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-[#9333EA]/15 border border-[#C084FC]/35 flex items-center justify-center text-[#C084FC] shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#C084FC]">
              Owner Management Console
            </div>
            <h1 className="font-display text-xl md:text-2xl font-extrabold text-[#F8F7FC]">
              B26 BOMBER Admin Panel
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="dark" size="sm" onClick={loadAdminData} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="danger" size="sm" onClick={onExitAdmin}>
            <LogOut className="w-4 h-4" />
            Exit Admin
          </Button>
        </div>
      </header>

      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs flex items-start gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-400/25 text-emerald-200'
              : 'bg-red-500/10 border-red-400/25 text-red-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{feedback.text}</span>
        </div>
      )}

      {/* Admin Sub-Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: 'overview', label: 'Overview', icon: Shield },
          { id: 'payments', label: `Payments (${pendingRequests})`, icon: CreditCard },
          { id: 'users', label: `Users (${totalUsers})`, icon: Users },
          { id: 'settings', label: 'Settings', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`morph-btn inline-flex items-center gap-2 pl-3.5 pr-1.5 py-1.5 min-h-[42px] rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'morph-explore'
                  : 'morph-secondary opacity-85 text-[#D8CFFF]'
              }`}
            >
              <span className="morph-btn-label inline-flex items-center gap-1.5">
                <Icon className="w-4 h-4" />
                {tab.label}
              </span>
              <span className="morph-orb w-5 h-5" aria-hidden="true">
                <ArrowRight className="morph-arrow w-3 h-3 text-white" />
              </span>
            </button>
          );
        })}
      </div>

      {/* Overview Stats */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { label: 'Total Registered Users', value: totalUsers, accent: 'text-[#F8F7FC]' },
            { label: 'Free Plan Users', value: freeUsers, accent: 'text-[#C4B5FD]' },
            { label: 'Lifetime Premium Users', value: premiumUsers, accent: 'text-[#E9D5FF]' },
            { label: 'Pending Requests', value: pendingRequests, accent: 'text-[#C084FC]' },
            { label: 'Approved Requests', value: approvedRequests, accent: 'text-emerald-400' },
            { label: 'Rejected Requests', value: rejectedRequests, accent: 'text-red-400' },
          ].map((stat) => (
            <div key={stat.label} className="surface-card rounded-2xl p-5 space-y-2">
              <div className="text-xs text-[#9892B8]">{stat.label}</div>
              <div className={`font-mono-tabular text-3xl font-bold ${stat.accent}`}>
                {loading ? '—' : stat.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Payment Verification List */}
      {activeTab === 'payments' && (
        <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
            Payment Verification Queue
          </h2>

          {requests.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#76709A]">
              No payment verification requests found.
            </div>
          ) : (
            <div className="divide-y divide-purple-300/10">
              {requests.map((req) => {
                const alreadyLifetime = lifetimeUserIds.has(req.user_id);
                const isDupTrx = (trxFrequency.get(req.transaction_id.trim().toLowerCase()) || 0) > 1;
                return (
                  <div
                    key={req.id}
                    className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#F8F7FC]">{req.user_name}</span>
                        <span className="text-xs text-[#9892B8]">{req.user_email}</span>
                        <span aria-hidden="true" className="text-[#76709A]">·</span>
                        <span
                          className={`text-xs font-semibold ${
                            req.status === 'APPROVED'
                              ? 'text-emerald-400'
                              : req.status === 'REJECTED'
                                ? 'text-red-400'
                                : 'text-[#C084FC]'
                          }`}
                        >
                          {req.status}
                        </span>
                        {req.status === 'PENDING' && alreadyLifetime && (
                          <span className="text-[11px] font-semibold text-amber-300">
                            · Already Lifetime
                          </span>
                        )}
                        {isDupTrx && (
                          <span className="text-[11px] font-semibold text-amber-300">
                            · Duplicate TrxID
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#C4B5FD]">
                        <span>{req.payment_method}</span>
                        <span aria-hidden="true" className="text-[#76709A]">·</span>
                        <span className="font-mono-tabular text-[#F8F7FC]">{req.amount}</span>
                        <span aria-hidden="true" className="text-[#76709A]">·</span>
                        <span className="font-mono-tabular">TrxID: {req.transaction_id}</span>
                        <span aria-hidden="true" className="text-[#76709A]">·</span>
                        <span className="text-[#76709A]">
                          {new Date(req.created_at).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      {req.screenshot_url && (
                        <Button
                          variant="dark"
                          size="sm"
                          onClick={() => setPreviewScreenshot(req)}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Proof
                        </Button>
                      )}

                      {req.status === 'PENDING' && (
                        <>
                          {!alreadyLifetime && (
                            <Button
                              variant="purple"
                              size="sm"
                              disabled={actionBusyId === req.id}
                              onClick={() => handleDecision(req, 'APPROVED')}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </Button>
                          )}
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={actionBusyId === req.id}
                            onClick={() => handleDecision(req, 'REJECTED')}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* User Management */}
      {activeTab === 'users' && (
        <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
            Registered Accounts
          </h2>

          {users.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#76709A]">
              No registered users loaded.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-purple-300/15 text-[#9892B8]">
                    <th className="py-3 pr-4 font-semibold">Trader</th>
                    <th className="py-3 px-4 font-semibold">Gmail</th>
                    <th className="py-3 px-4 font-semibold">Membership</th>
                    <th className="py-3 pl-4 text-right font-semibold">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-300/10">
                  {users.map((u) => {
                    const premium = u.lifetime_premium || u.membership_type === 'PREMIUM';
                    return (
                      <tr key={u.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 pr-4 font-semibold text-[#F8F7FC]">{u.name}</td>
                        <td className="py-3 px-4 text-[#9892B8]">{u.email}</td>
                        <td
                          className={`py-3 px-4 font-semibold ${
                            premium ? 'text-[#C084FC]' : 'text-[#C4B5FD]'
                          }`}
                        >
                          {premium ? 'Lifetime Premium' : 'Free Plan'}
                        </td>
                        <td className="py-3 pl-4 text-right font-mono-tabular text-[#9892B8]">
                          {new Date(u.created_at).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Payment & QUANTEX API Settings */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-5">
            <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
              Payment Configuration
            </h2>

            <form onSubmit={handleSaveConfig} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#C4B5FD]">Nagad Number</label>
                <input
                  type="text"
                  value={config.nagad_number}
                  onChange={(e) => setConfig({ ...config, nagad_number: e.target.value })}
                  required
                  className="w-full surface-inset rounded-xl px-4 py-2.5 text-sm font-mono-tabular text-[#F8F7FC] focus:outline-none focus:border-[#C084FC]/60"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#C4B5FD]">
                  Nagad Price (BDT)
                </label>
                <input
                  type="text"
                  value={config.nagad_price_bdt}
                  onChange={(e) => setConfig({ ...config, nagad_price_bdt: e.target.value })}
                  required
                  className="w-full surface-inset rounded-xl px-4 py-2.5 text-sm font-mono-tabular text-[#F8F7FC] focus:outline-none focus:border-[#C084FC]/60"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#C4B5FD]">Binance UID</label>
                <input
                  type="text"
                  value={config.binance_uid}
                  onChange={(e) => setConfig({ ...config, binance_uid: e.target.value })}
                  required
                  className="w-full surface-inset rounded-xl px-4 py-2.5 text-sm font-mono-tabular text-[#F8F7FC] focus:outline-none focus:border-[#C084FC]/60"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#C4B5FD]">
                  Binance Price (USD)
                </label>
                <input
                  type="text"
                  value={config.binance_price_usd}
                  onChange={(e) => setConfig({ ...config, binance_price_usd: e.target.value })}
                  required
                  className="w-full surface-inset rounded-xl px-4 py-2.5 text-sm font-mono-tabular text-[#F8F7FC] focus:outline-none focus:border-[#C084FC]/60"
                />
              </div>

              <Button variant="purple" size="md" type="submit" className="w-full">
                Save Payment Settings
              </Button>
            </form>
          </section>

          <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-4 h-4 text-[#C084FC]" />
                <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
                  QUANTEX Developer API (QX_API_KEY)
                </h2>
              </div>
              <span
                className={`text-[11px] font-bold ${
                  qxKeyStatus?.configured ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {qxKeyStatus?.configured ? 'Configured' : 'Not Set'}
              </span>
            </div>

            <div className="surface-inset rounded-2xl p-3.5 text-xs space-y-1 text-[#C4B5FD]">
              <div>
                Status:{' '}
                <span className="font-semibold text-[#F8F7FC]">
                  {qxKeyStatus?.source === 'env'
                    ? 'Active via server QX_API_KEY secret'
                    : qxKeyStatus?.source === 'admin_runtime'
                      ? 'Active via Admin server memory'
                      : 'Missing — add QX_API_KEY in server Secrets or below'}
                </span>
              </div>
              {qxKeyStatus?.maskedPrefix && (
                <div className="font-mono-tabular text-[11px] text-[#9892B8]">
                  Active Key: {qxKeyStatus.maskedPrefix}
                </div>
              )}
            </div>

            <form onSubmit={handleSaveQuantexKey} className="space-y-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#C4B5FD]">
                  Set / Update Server QUANTEX Key
                </label>
                <input
                  type="password"
                  value={qxKeyInput}
                  onChange={(e) => setQxKeyInput(e.target.value)}
                  placeholder="qx_live_••••••••••••••••"
                  autoComplete="off"
                  className="w-full surface-inset rounded-xl px-4 py-2.5 text-sm font-mono-tabular text-[#F8F7FC] focus:outline-none focus:border-[#C084FC]/60"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="purple"
                  size="sm"
                  type="submit"
                  disabled={qxBusy || !qxKeyInput.trim()}
                >
                  Verify &amp; Save Key
                </Button>
                <Button
                  variant="dark"
                  size="sm"
                  type="button"
                  onClick={handleTestQuantexEndpoints}
                  disabled={qxBusy}
                >
                  <Activity className="w-3.5 h-3.5" />
                  Test Endpoints
                </Button>
                {qxKeyStatus?.source === 'admin_runtime' && (
                  <Button
                    variant="danger"
                    size="sm"
                    type="button"
                    onClick={handleClearQuantexKey}
                    disabled={qxBusy}
                  >
                    Clear Runtime Key
                  </Button>
                )}
              </div>
            </form>

            {qxChecks.length > 0 && (
              <div className="surface-inset rounded-2xl p-3 space-y-2 max-h-64 overflow-y-auto">
                {qxChecks.map((chk) => (
                  <div
                    key={chk.name}
                    className="flex items-start justify-between gap-2 text-[11px] border-b border-purple-300/10 pb-1.5 last:border-b-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="font-mono-tabular font-bold text-[#F8F7FC]">{chk.name}</div>
                      {chk.message && (
                        <div className="text-[10px] text-[#9892B8] break-words">{chk.message}</div>
                      )}
                    </div>
                    <span
                      className={`font-mono-tabular font-bold shrink-0 ${
                        chk.ok ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {chk.httpStatus} {chk.ok ? 'OK' : chk.code || 'ERR'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-5 lg:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
                Daily Leaderboard Winner Reward &amp; Mystery Box Control
              </h2>
              <span className="text-[11px] font-mono-tabular text-amber-300 font-bold">
                Default #1 Prize: +4 Extra Signals
              </span>
            </div>

            <form onSubmit={handleSaveEngagementSettings} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#C4B5FD]">
                  Daily #1 Winner Bonus Signals (0 – 25)
                </label>
                <input
                  type="number"
                  min={0}
                  max={25}
                  value={engSettings.winner_bonus_signals}
                  onChange={(e) =>
                    setEngSettings({
                      ...engSettings,
                      winner_bonus_signals: Math.max(0, Math.min(25, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full surface-inset rounded-xl px-4 py-2.5 text-sm font-mono-tabular text-[#F8F7FC] focus:outline-none focus:border-[#C084FC]/60"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#C4B5FD]">
                  Daily #1 Winner Bonus XP (0 – 500)
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={engSettings.winner_xp_bonus}
                  onChange={(e) =>
                    setEngSettings({
                      ...engSettings,
                      winner_xp_bonus: Math.max(0, Math.min(500, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full surface-inset rounded-xl px-4 py-2.5 text-sm font-mono-tabular text-[#F8F7FC] focus:outline-none focus:border-[#C084FC]/60"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#C4B5FD]">
                  Winner Reward Mode
                </label>
                <select
                  value={engSettings.winner_reward_mode}
                  onChange={(e) =>
                    setEngSettings({
                      ...engSettings,
                      winner_reward_mode:
                        e.target.value === 'SPECIAL_REWARD' ? 'SPECIAL_REWARD' : 'BONUS_SIGNALS',
                    })
                  }
                  className="w-full surface-inset rounded-xl px-4 py-2.5 text-sm text-[#F8F7FC] focus:outline-none focus:border-[#C084FC]/60"
                >
                  <option value="BONUS_SIGNALS">Extra Bonus Signals</option>
                  <option value="SPECIAL_REWARD">Special Custom Reward (+ Signals)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#C4B5FD]">
                  Special Reward Label (Optional)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={engSettings.winner_special_reward}
                  onChange={(e) =>
                    setEngSettings({ ...engSettings, winner_special_reward: e.target.value })
                  }
                  placeholder="e.g. Champion Vault Bonus"
                  className="w-full surface-inset rounded-xl px-4 py-2.5 text-sm text-[#F8F7FC] focus:outline-none focus:border-[#C084FC]/60"
                />
              </div>

              <div className="md:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#E9D5FF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={engSettings.mystery_box_enabled}
                    onChange={(e) =>
                      setEngSettings({ ...engSettings, mystery_box_enabled: e.target.checked })
                    }
                    className="w-4 h-4 accent-purple-500 rounded"
                  />
                  <span>Enable Daily Mystery Box Openings for Users</span>
                </label>

                <Button variant="purple" size="md" type="submit" className="sm:w-64">
                  Save Engagement Settings
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};
