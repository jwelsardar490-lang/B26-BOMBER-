import React, { useEffect, useState } from 'react';
import {
  HelpCircle,
  ArrowLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Send,
  ExternalLink,
  QrCode,
  ShieldCheck,
  Headphones,
  FileText,
  Upload,
  X,
  Clock,
} from 'lucide-react';
import { UserProfile, SupportTicketCategory, SupportTicketRecord } from '../types';
import { dbService } from '../services/dbService';
import {
  TELEGRAM_CONTACT_URL,
  WHATSAPP_CONTACT_URL,
  TELEGRAM_QR_IMAGE,
  TelegramIcon,
  WhatsAppIcon,
} from '../components/SupportChannels';
import { usePlatform } from '../context/PlatformContext';
import { useTheme } from '../context/ThemeContext';

interface HelpSupportPageProps {
  user: UserProfile;
  onBack: () => void;
}

export const HelpSupportPage: React.FC<HelpSupportPageProps> = ({ user, onBack }) => {
  const { isGoldvest } = usePlatform();
  const { theme } = useTheme();
  const isLightSurface = isGoldvest ? theme !== 'dark' : theme === 'light';

  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [showQr, setShowQr] = useState<boolean>(false);

  // Support Form State
  const [category, setCategory] = useState<SupportTicketCategory>('Technical Issue');
  const [description, setDescription] = useState<string>('');
  const [screenshotBase64, setScreenshotBase64] = useState<string>('');
  const [screenshotName, setScreenshotName] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);

  useEffect(() => {
    let mounted = true;
    dbService
      .getUserSupportTickets(user.id)
      .then((res) => {
        if (mounted && Array.isArray(res)) {
          setTickets(res);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [user.id, successMsg]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScreenshotName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const maxDim = 900;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        let quality = 0.85;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 175000 && quality > 0.3) {
          quality -= 0.15;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        setScreenshotBase64(dataUrl);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setScreenshotBase64('');
    setScreenshotName('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (description.trim().length < 10) {
      setErrorMsg('Please describe your issue with at least 10 characters.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      await dbService.submitSupportTicket(user.id, {
        category,
        description,
        screenshot_url: screenshotBase64 || undefined,
      });
      setSuccessMsg(true);
      setDescription('');
      setScreenshotBase64('');
      setScreenshotName('');
      setTimeout(() => setSuccessMsg(false), 5000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit support ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const faqItems = [
    {
      q: 'How accurate are B26 Bomber Signals?',
      a: 'Signals combine multi-timeframe EMA alignment, RSI momentum, and order-block liquidity zones to maintain a verified multi-pair accuracy benchmark of 86%.',
    },
    {
      q: 'How does the Login Streak & 3D Flame evolve?',
      a: 'Daily check-ins advance your consecutive streak counter, unlocking higher flame intensity tiers, bonus trophy points, and priority VIP progression.',
    },
    {
      q: 'How do I activate Lifetime VIP Membership?',
      a: 'Open the Upgrade tab, complete your transfer via Binance USDT or Nagad Personal, and submit your Transaction ID with a confirmation screenshot for fast verification.',
    },
    {
      q: 'What is the difference between LIVE and OTC markets?',
      a: 'LIVE pairs follow standard interbank session hours (London, New York, Tokyo). OTC pairs operate 24/7 including weekends with dedicated synthetic volatility smoothing.',
    },
  ];

  const selectOptionClass = isLightSurface
    ? 'bg-amber-50 text-slate-900'
    : 'bg-[#1b1038] text-white';

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-2 pb-28 md:pb-12 space-y-5 animate-page-enter">
      {/* Page Header */}
      <div
        className={`flex items-center justify-between pb-4 border-b ${
          isGoldvest
            ? isLightSurface
              ? 'border-[#B45309]/20'
              : 'border-amber-400/20'
            : isLightSurface
            ? 'border-purple-900/12'
            : 'border-purple-200/15'
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="morph-btn morph-secondary w-10 h-10 rounded-2xl flex items-center justify-center cursor-pointer"
            aria-label="Back to Dashboard"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shadow-lg ${
                  isGoldvest
                    ? 'bg-gradient-to-br from-[#B45309] to-[#78350F] text-[#FFF8E7] shadow-[0_6px_16px_rgba(180,83,9,0.4)]'
                    : 'bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-[0_6px_16px_rgba(244,63,94,0.4)]'
                }`}
              >
                <HelpCircle className="w-4 h-4" />
              </div>
              <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#F8F7FC] tracking-tight text-3d">
                Help &amp; Support Center
              </h1>
            </div>
            <p className="text-xs text-[#B7AEDB] mt-0.5">
              Direct analyst concierge, instant FAQ answers &amp; priority ticket desk
            </p>
          </div>
        </div>

        <span
          className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-mono-tabular font-bold ${
            isGoldvest
              ? isLightSurface
                ? 'text-[#78350F]'
                : 'text-amber-300'
              : isLightSurface
              ? 'text-rose-700'
              : 'text-pink-300'
          }`}
        >
          <Headphones className="w-4 h-4" /> 24/7 Priority Desk
        </span>
      </div>

      {/* Horizontal Direct Concierge Contact Dock */}
      <div className="surface-card rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 font-display text-sm sm:text-base font-extrabold text-[#F8F7FC]">
              <ShieldCheck
                className={`w-4 h-4 ${isGoldvest ? 'text-amber-500' : 'text-cyan-400'}`}
              />
              <span>Direct Support Channels</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono-tabular font-bold border ${
                  isLightSurface
                    ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                }`}
              >
                Online 24/7
              </span>
            </div>
            <p className="text-xs text-[#B7AEDB]">
              Connect directly with B26 BOMBER specialists for account or trade support.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={TELEGRAM_CONTACT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="morph-btn morph-primary rounded-2xl px-4 py-2.5 flex items-center gap-2.5 text-xs font-bold cursor-pointer"
            >
              <TelegramIcon className="w-4 h-4 shrink-0" />
              <span>Telegram</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>

            <a
              href={WHATSAPP_CONTACT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="morph-btn morph-special rounded-2xl px-4 py-2.5 flex items-center gap-2.5 text-xs font-bold cursor-pointer"
            >
              <WhatsAppIcon className="w-4 h-4 shrink-0" />
              <span>WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>

            <button
              type="button"
              onClick={() => setShowQr((v) => !v)}
              className="morph-btn morph-secondary rounded-2xl px-3.5 py-2.5 flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              aria-expanded={showQr}
            >
              <QrCode className="w-4 h-4" />
              <span>{showQr ? 'Hide QR' : 'Telegram QR'}</span>
            </button>
          </div>
        </div>

        {showQr && (
          <div className="surface-inset rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-center gap-4 animate-page-enter">
            <div className="w-36 h-36 rounded-2xl bg-white p-1.5 overflow-hidden flex items-center justify-center shadow-lg shrink-0">
              <img
                src={TELEGRAM_QR_IMAGE}
                alt="Telegram QR"
                className="w-full h-full object-cover scale-[1.28]"
              />
            </div>
            <div className="text-center sm:text-left space-y-1 max-w-xs">
              <div className="font-display text-sm font-bold text-[#F8F7FC]">
                Instant Telegram Verification
              </div>
              <p className="text-xs text-[#B7AEDB] leading-relaxed">
                Scan with your phone camera to open our verified Telegram support desk directly.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Main Split: Knowledge Index (Left 5) + Priority Ticket Composer (Right 7) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Numbered Knowledge Index (FAQ) */}
        <div className="lg:col-span-5 surface-card rounded-3xl p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h2 className="font-display text-sm sm:text-base font-extrabold text-[#F8F7FC] flex items-center gap-2">
              <FileText className={`w-4 h-4 ${isGoldvest ? 'text-amber-500' : 'text-pink-400'}`} />
              Knowledge Index
            </h2>
            <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#B7AEDB]">
              4 Guides
            </span>
          </div>

          <div
            className={`divide-y ${
              isGoldvest
                ? isLightSurface
                  ? 'divide-[#B45309]/15'
                  : 'divide-amber-300/15'
                : isLightSurface
                ? 'divide-purple-900/10'
                : 'divide-white/10'
            }`}
          >
            {faqItems.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={idx} className="py-1">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full py-3 px-1 text-left flex items-start justify-between gap-3 cursor-pointer group"
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`font-mono-tabular text-[11px] font-black pt-0.5 shrink-0 ${
                          isOpen
                            ? isGoldvest
                              ? 'text-amber-500'
                              : 'text-pink-400'
                            : 'text-[#B7AEDB]'
                        }`}
                      >
                        0{idx + 1}
                      </span>
                      <span className="font-display text-xs sm:text-[13px] font-bold text-[#F8F7FC] leading-snug group-hover:opacity-90">
                        {faq.q}
                      </span>
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 text-[#B7AEDB] transition-transform duration-200 shrink-0 mt-0.5 ${
                        isOpen
                          ? isGoldvest
                            ? 'rotate-90 text-amber-500'
                            : 'rotate-90 text-pink-400'
                          : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="pl-7 pr-2 pb-3 text-xs text-[#B7AEDB] leading-relaxed animate-page-enter">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Ticket Composer + Submitted Tracker */}
        <div className="lg:col-span-7 space-y-5">
          <div className="surface-card-highlight rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <AlertCircle
                  className={`w-4 h-4 ${isGoldvest ? 'text-amber-500' : 'text-pink-400'}`}
                />
                <h2 className="font-display text-sm sm:text-base font-extrabold text-[#F8F7FC]">
                  Submit Support Ticket
                </h2>
              </div>
              <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#B7AEDB]">
                Direct Sync
              </span>
            </div>

            {successMsg ? (
              <div
                className={`p-4 rounded-2xl border text-xs font-bold flex items-center gap-2.5 animate-page-enter ${
                  isLightSurface
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800'
                    : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                }`}
              >
                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-500" />
                <span>
                  Ticket submitted successfully! A verified agent will review your request shortly.
                </span>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {errorMsg && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-semibold ${
                      isLightSurface
                        ? 'bg-red-500/15 border-red-500/35 text-red-700'
                        : 'bg-red-500/20 border-red-400/40 text-red-200'
                    }`}
                  >
                    {errorMsg}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#B7AEDB] mb-1.5">
                    Inquiry Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                    className={`w-full px-3.5 py-2.5 rounded-xl surface-inset border text-[#F8F7FC] text-xs sm:text-sm font-semibold focus:outline-none transition-colors cursor-pointer ${
                      isGoldvest
                        ? 'border-amber-500/30 focus:border-amber-500'
                        : 'border-purple-300/25 focus:border-pink-400'
                    }`}
                  >
                    <option value="Technical Issue" className={selectOptionClass}>
                      Technical Issue
                    </option>
                    <option value="Signal Discrepancy" className={selectOptionClass}>
                      Signal Discrepancy
                    </option>
                    <option value="Account & Billing" className={selectOptionClass}>
                      Account &amp; Billing
                    </option>
                    <option value="Other" className={selectOptionClass}>
                      Other Inquiry
                    </option>
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#B7AEDB]">
                      Detailed Description
                    </label>
                    <span className="text-[10px] text-[#B7AEDB] font-mono-tabular">
                      {description.length} chars (min 10)
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe your question or issue clearly..."
                    className={`w-full px-3.5 py-2.5 rounded-xl surface-inset border text-[#F8F7FC] text-xs sm:text-sm focus:outline-none transition-colors resize-none ${
                      isGoldvest
                        ? 'border-amber-500/30 focus:border-amber-500'
                        : 'border-purple-300/25 focus:border-pink-400'
                    }`}
                    required
                  />
                </div>

                {/* Screenshot Upload & Preview */}
                <div>
                  {screenshotName ? (
                    <div className="surface-inset rounded-xl p-2.5 flex items-center justify-between gap-3 border border-white/10 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {screenshotBase64 && (
                          <img
                            src={screenshotBase64}
                            alt="Uploaded screenshot preview"
                            className="w-10 h-10 rounded-lg object-cover border border-white/15 shrink-0"
                          />
                        )}
                        <span className="text-[#F8F7FC] font-medium truncate">
                          {screenshotName}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveImage}
                        className="text-rose-400 hover:text-rose-300 p-1.5 cursor-pointer shrink-0"
                        title="Remove attachment"
                        aria-label="Remove attachment"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label
                      className={`surface-inset rounded-xl p-3 border border-dashed flex items-center justify-center gap-2 text-xs text-[#B7AEDB] hover:text-[#F8F7FC] cursor-pointer transition-colors ${
                        isGoldvest ? 'border-amber-500/35' : 'border-purple-300/30'
                      }`}
                    >
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageUpload}
                      />
                      <Upload
                        className={`w-4 h-4 ${isGoldvest ? 'text-amber-500' : 'text-pink-400'}`}
                      />
                      <span>Attach Error Screenshot (Optional)</span>
                    </label>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="morph-btn morph-explore w-full py-2.5 rounded-2xl flex items-center justify-center gap-2 font-display text-sm font-bold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span>Submitting Ticket...</span>
                    </span>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Submit Priority Ticket</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* User's Recent Support Tickets Tracker */}
          {tickets.length > 0 && (
            <div className="surface-card rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#B7AEDB] flex items-center gap-1.5">
                  <Clock className={`w-3.5 h-3.5 ${isGoldvest ? 'text-amber-500' : 'text-pink-400'}`} />
                  Your Active Tickets
                </h3>
                <span className="font-mono-tabular text-[11px] font-bold text-[#F8F7FC]">
                  {tickets.length}
                </span>
              </div>
              <div className="divide-y divide-white/10 max-h-[240px] overflow-y-auto no-scrollbar">
                {tickets.map((t) => (
                  <div key={t.id} className="py-3 first:pt-1 last:pb-1 space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-bold text-[#F8F7FC]">{t.category}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono-tabular font-bold border ${
                          t.status === 'RESOLVED'
                            ? isLightSurface
                              ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                            : isLightSurface
                            ? 'bg-amber-500/15 text-amber-800 border-amber-500/35'
                            : 'bg-amber-500/20 text-amber-300 border-amber-400/30'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#B7AEDB] line-clamp-2 leading-relaxed">
                      {t.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
