import React, { useState, useEffect } from 'react';
import { Button } from '../components/Button';
import { UpgradeSupportSection } from '../components/SupportChannels';
import { UserProfile, PaymentMethod, PaymentRequest, AdminConfig } from '../types';
import { dbService, DEFAULT_ADMIN_CONFIG } from '../services/dbService';
import { usePageLoadingEffect } from '../context/LoadingContext';
import {
  Crown,
  Copy,
  Check,
  ShieldCheck,
  Upload,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ImageIcon,
} from 'lucide-react';

interface UpgradeProps {
  user: UserProfile;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Only PNG, JPG, or WEBP screenshot images are accepted.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Screenshot file size must be 5MB or smaller.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxWidth = 900;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image processor unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let quality = 0.72;
        let result = canvas.toDataURL('image/jpeg', quality);
        while (result.length > 175_000 && quality > 0.3) {
          quality -= 0.12;
          result = canvas.toDataURL('image/jpeg', quality);
        }
        if (result.length > 195_000) {
          reject(new Error('Image is too complex after compression. Please upload a clearer crop.'));
          return;
        }
        resolve(result);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const Upgrade: React.FC<UpgradeProps> = ({ user }) => {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('NAGAD');
  const [transactionId, setTransactionId] = useState('');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState('');
  const [screenshotName, setScreenshotName] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [config, setConfig] = useState<AdminConfig>(DEFAULT_ADMIN_CONFIG);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const isLifetime = user.lifetime_premium || user.membership_type === 'PREMIUM';
  const hasPending = requests.some((r) => r.status === 'PENDING');

  useEffect(() => {
    loadData();
  }, [user.id]);

  usePageLoadingEffect('upgrade', loadingHistory, 'Almost Ready...');

  const loadData = async () => {
    setLoadingHistory(true);
    try {
      const [reqs, cfg] = await Promise.all([
        dbService.getUserPaymentRequests(user.id),
        dbService.getPaymentConfig(),
      ]);
      setRequests(reqs);
      setConfig(cfg);
    } catch (err) {
      console.error('Failed to load upgrade data:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleCopy = (value: string) => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      setScreenshotDataUrl(compressed);
      setScreenshotName(file.name);
    } catch (err) {
      setScreenshotDataUrl('');
      setScreenshotName('');
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process screenshot.');
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (isLifetime) {
      setErrorMsg('Your account already holds Lifetime Premium access.');
      return;
    }
    if (transactionId.trim().length < 3) {
      setErrorMsg('Please enter a valid Transaction ID.');
      return;
    }
    if (!screenshotDataUrl) {
      setErrorMsg('Please upload your payment confirmation screenshot.');
      return;
    }

    setSubmitting(true);
    try {
      const amount =
        selectedMethod === 'NAGAD'
          ? `BDT ${config.nagad_price_bdt}`
          : `USD ${config.binance_price_usd}`;

      await dbService.submitPaymentRequest({
        user_id: user.id,
        user_name: user.name,
        user_email: user.email,
        payment_method: selectedMethod,
        amount,
        transaction_id: transactionId.trim(),
        screenshot_url: screenshotDataUrl,
      });

      setSuccessMsg(
        'Payment request submitted. Once an administrator verifies your transaction, Lifetime Premium activates permanently.'
      );
      setTransactionId('');
      setScreenshotDataUrl('');
      setScreenshotName('');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit payment request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg md:max-w-4xl mx-auto px-4 pt-4 pb-28 md:pb-12 space-y-5 animate-page-enter">
      {/* Lifetime Membership Summary Card */}
      <section className="surface-card-highlight rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C084FC]">
            <Crown className="w-4 h-4 text-[#EAB308]" />
            <span>Lifetime Membership</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#F8F7FC]">
            B26 BOMBER Lifetime Premium
          </h1>
          <p className="text-xs sm:text-sm text-[#9892B8] leading-relaxed">
            One-time activation with permanent access. Unlimited signals and preserved entitlement across all updates.
          </p>
        </div>

        <div className="surface-inset rounded-2xl px-5 py-3.5 shrink-0 space-y-0.5 text-left md:text-right">
          <span className="text-[11px] text-[#9892B8] block">One-Time Fee</span>
          <div className="font-mono-tabular text-base sm:text-lg font-bold text-[#F8F7FC]">
            BDT {config.nagad_price_bdt}{' '}
            <span className="text-[#76709A] font-sans text-xs">or</span> USD {config.binance_price_usd}
          </div>
          <span className="text-[11px] text-[#76709A] block">Permanent access</span>
        </div>
      </section>

      {isLifetime && (
        <div className="surface-card rounded-2xl p-5 flex items-center gap-4 border border-emerald-400/25">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold text-[#F8F7FC]">
              Lifetime Premium Active
            </h2>
            <p className="text-xs text-[#9892B8] mt-0.5">
              Your permanent Lifetime entitlement is active on your account.
            </p>
          </div>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/25 text-emerald-200 text-xs flex items-start gap-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-400/25 text-red-200 text-xs flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{errorMsg}</span>
        </div>
      )}

      {!isLifetime && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          {/* Payment Method & Instructions */}
          <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-5 flex flex-col justify-between">
            <div className="space-y-4">
              <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
                1. Select Payment Method
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedMethod('NAGAD')}
                  className={`morph-btn p-3.5 rounded-2xl text-left cursor-pointer ${
                    selectedMethod === 'NAGAD'
                      ? 'morph-explore text-[#F8F7FC]'
                      : 'morph-secondary opacity-85 text-[#D8CFFF]'
                  }`}
                >
                  <div className="morph-btn-label font-display text-sm font-bold text-3d">Nagad</div>
                  <div className="font-mono-tabular text-xs font-semibold text-[#F472B6] mt-1">
                    BDT {config.nagad_price_bdt}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMethod('BINANCE')}
                  className={`morph-btn p-3.5 rounded-2xl text-left cursor-pointer ${
                    selectedMethod === 'BINANCE'
                      ? 'morph-explore text-[#F8F7FC]'
                      : 'morph-secondary opacity-85 text-[#D8CFFF]'
                  }`}
                >
                  <div className="morph-btn-label font-display text-sm font-bold text-3d">Binance UID</div>
                  <div className="font-mono-tabular text-xs font-semibold text-[#F472B6] mt-1">
                    USD {config.binance_price_usd}
                  </div>
                </button>
              </div>

              <div className="surface-inset rounded-2xl p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[11px] text-[#9892B8] block">
                      {selectedMethod === 'NAGAD' ? 'Nagad Number' : 'Binance UID'}
                    </span>
                    <span className="font-mono-tabular text-lg font-bold text-[#F8F7FC]">
                      {selectedMethod === 'NAGAD' ? config.nagad_number : config.binance_uid}
                    </span>
                  </div>
                  <Button
                    variant="dark"
                    size="sm"
                    onClick={() =>
                      handleCopy(
                        selectedMethod === 'NAGAD' ? config.nagad_number : config.binance_uid
                      )
                    }
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        {selectedMethod === 'NAGAD' ? 'Copy Number' : 'Copy UID'}
                      </>
                    )}
                  </Button>
                </div>

                <ol className="space-y-1.5 pt-3 border-t border-purple-300/10 text-xs text-[#C4B5FD]/85 list-decimal list-inside leading-relaxed">
                  {selectedMethod === 'NAGAD' ? (
                    <>
                      <li>Open Nagad and select Send Money.</li>
                      <li>
                        Enter number{' '}
                        <span className="font-mono-tabular font-semibold text-white">
                          {config.nagad_number}
                        </span>
                        .
                      </li>
                      <li>
                        Send exactly{' '}
                        <span className="font-mono-tabular font-semibold text-white">
                          BDT {config.nagad_price_bdt}
                        </span>
                        .
                      </li>
                      <li>Save the screenshot and Transaction ID.</li>
                    </>
                  ) : (
                    <>
                      <li>Open Binance and select UID Transfer.</li>
                      <li>
                        Enter Binance UID{' '}
                        <span className="font-mono-tabular font-semibold text-white">
                          {config.binance_uid}
                        </span>
                        .
                      </li>
                      <li>
                        Send exactly{' '}
                        <span className="font-mono-tabular font-semibold text-white">
                          USD {config.binance_price_usd}
                        </span>
                        .
                      </li>
                      <li>Save the screenshot and Transaction ID.</li>
                    </>
                  )}
                </ol>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#76709A] pt-2">
              <ShieldCheck className="w-4 h-4 text-[#C084FC] shrink-0" />
              <span>Admin verification activates Lifetime Premium permanently.</span>
            </div>
          </section>

          {/* Transaction Submission Form */}
          <section className="surface-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between">
            {hasPending ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-8 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#9333EA]/15 border border-[#C084FC]/30 flex items-center justify-center text-[#C084FC]">
                  <Clock className="w-5 h-5" />
                </div>
                <h2 className="font-display text-base font-bold text-[#F8F7FC]">
                  Verification Pending Review
                </h2>
                <p className="text-xs text-[#9892B8] max-w-xs leading-relaxed">
                  Your payment request is under review by an administrator. Duplicate submissions are paused.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitPayment} className="space-y-4">
                <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
                  2. Submit Verification Details
                </h2>

                <div className="space-y-1.5">
                  <label
                    htmlFor="trx-id-input"
                    className="block text-xs font-medium text-[#C4B5FD]"
                  >
                    Transaction ID
                  </label>
                  <input
                    id="trx-id-input"
                    type="text"
                    placeholder="Enter Transaction ID"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    required
                    className="w-full surface-inset rounded-xl px-4 py-3 text-sm font-mono-tabular text-[#F8F7FC] placeholder-[#76709A] focus:outline-none focus:border-[#C084FC]/60 transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#C4B5FD]">
                    Payment Screenshot
                  </label>
                  <label className="relative flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-purple-300/20 hover:border-[#C084FC]/50 bg-[#0B0918] p-5 text-center cursor-pointer transition-colors">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                    {screenshotDataUrl ? (
                      <div className="flex items-center gap-3 w-full">
                        <img
                          src={screenshotDataUrl}
                          alt="Payment receipt preview"
                          className="w-12 h-12 rounded-xl object-cover border border-purple-300/20 shrink-0"
                        />
                        <div className="text-left min-w-0 flex-1">
                          <div className="text-xs font-semibold text-emerald-400 truncate">
                            {screenshotName || 'Screenshot ready'}
                          </div>
                          <div className="text-[11px] text-[#9892B8]">
                            Tap to replace image
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="w-10 h-10 rounded-xl bg-[#1A1633] border border-purple-300/15 flex items-center justify-center text-[#C084FC]">
                          <Upload className="w-4 h-4" />
                        </div>
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-[#F8F7FC]">
                            Upload Payment Screenshot
                          </div>
                          <div className="text-[11px] text-[#76709A]">
                            PNG, JPG, or WEBP up to 5MB
                          </div>
                        </div>
                      </>
                    )}
                  </label>
                </div>

                <Button
                  variant="gold"
                  morphRole="special"
                  size="lg"
                  type="submit"
                  disabled={submitting}
                  className="w-full"
                >
                  {submitting ? 'Submitting Request...' : 'Submit Payment Request'}
                </Button>
              </form>
            )}
          </section>
        </div>
      )}

      {/* Payment Request History */}
      <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-purple-300/10">
          <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
            Payment Request History
          </h2>
          <span className="font-mono-tabular text-xs text-[#9892B8]">
            {requests.length} {requests.length === 1 ? 'record' : 'records'}
          </span>
        </div>

        {loadingHistory ? (
          <div className="py-6 text-center text-xs text-[#9892B8]">Loading payment history...</div>
        ) : requests.length === 0 ? (
          <div className="py-8 text-center space-y-1">
            <ImageIcon className="w-6 h-6 text-[#76709A] mx-auto mb-2" />
            <div className="text-sm font-medium text-[#F8F7FC]">No Payment Requests</div>
            <p className="text-xs text-[#76709A]">
              Submitted Nagad or Binance verification requests appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-purple-300/10">
            {requests.map((req) => (
              <div
                key={req.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#F8F7FC]">
                    <span>{req.payment_method === 'NAGAD' ? 'Nagad' : 'Binance UID'}</span>
                    <span aria-hidden="true" className="text-[#76709A]">·</span>
                    <span className="font-mono-tabular text-[#C084FC]">{req.amount}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#9892B8]">
                    <span className="font-mono-tabular">TrxID: {req.transaction_id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(req.created_at).toLocaleString()}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-semibold shrink-0">
                  {req.status === 'APPROVED' && (
                    <span className="inline-flex items-center gap-1.5 text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" /> Approved
                    </span>
                  )}
                  {req.status === 'PENDING' && (
                    <span className="inline-flex items-center gap-1.5 text-[#C084FC]">
                      <Clock className="w-4 h-4" /> Pending
                    </span>
                  )}
                  {req.status === 'REJECTED' && (
                    <span className="inline-flex items-center gap-1.5 text-red-400">
                      <XCircle className="w-4 h-4" /> Rejected
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <UpgradeSupportSection />
    </div>
  );
};
