import React, { useEffect, useState } from 'react';
import {
  HelpCircle,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Send,
  ExternalLink,
  QrCode,
  MessageCircle,
} from 'lucide-react';
import { UserProfile, SupportTicketCategory, SupportTicketRecord } from '../../types';
import { dbService } from '../../services/dbService';
import { TELEGRAM_CONTACT_URL, WHATSAPP_CONTACT_URL, TELEGRAM_QR_IMAGE } from '../SupportChannels';

interface SidebarSupportViewProps {
  user: UserProfile;
}

export const SidebarSupportView: React.FC<SidebarSupportViewProps> = ({ user }) => {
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
    dbService.getUserSupportTickets(user.id).then((res) => {
      if (mounted && Array.isArray(res)) {
        setTickets(res);
      }
    }).catch(() => {});
    return () => {
      mounted = false;
    };
  }, [user.id, successMsg]);

  // Compress screenshot using canvas matching Upgrade.tsx logic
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

  return (
    <div className="space-y-4 animate-page-enter">
      {/* Official Contact Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <a
          href={TELEGRAM_CONTACT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="morph-btn morph-primary rounded-xl px-3 py-2.5 flex items-center justify-between text-xs font-bold text-white cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-cyan-300" /> Telegram
          </span>
          <ExternalLink className="w-3.5 h-3.5 opacity-80" />
        </a>

        <a
          href={WHATSAPP_CONTACT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="morph-btn morph-special rounded-xl px-3 py-2.5 flex items-center justify-between text-xs font-bold text-white cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-[#4ADE80]" /> WhatsApp
          </span>
          <ExternalLink className="w-3.5 h-3.5 opacity-80" />
        </a>
      </div>

      <button
        type="button"
        onClick={() => setShowQr((v) => !v)}
        className="w-full py-2 rounded-xl surface-inset text-xs font-bold text-purple-200 hover:text-white flex items-center justify-center gap-2 cursor-pointer transition-colors"
      >
        <QrCode className="w-4 h-4 text-pink-300" />
        <span>{showQr ? 'Hide Telegram QR Code' : 'Show Telegram QR Code'}</span>
      </button>

      {showQr && (
        <div className="surface-inset rounded-2xl p-4 flex flex-col items-center gap-2 animate-page-enter">
          <div className="w-40 h-40 rounded-2xl bg-white p-1.5 overflow-hidden flex items-center justify-center shadow">
            <img src={TELEGRAM_QR_IMAGE} alt="Telegram QR" className="w-full h-full object-cover scale-[1.28]" />
          </div>
          <span className="text-[11px] text-[#B7AEDB]">Scan with Telegram app</span>
        </div>
      )}

      {/* FAQs */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-[#B7AEDB] px-1">
          Frequently Asked Questions
        </div>

        {[
          {
            q: 'How accurate are B26 Bomber Signals?',
            a: 'Signals combine multi-indicator confluence (EMA, RSI, Volume, Price Action) with an average verified accuracy of 86%.',
          },
          {
            q: 'How does the Digital Collection and Streak work?',
            a: 'Your consecutive login days automatically evolve your 3D red flame and unlock exclusive multi-layered metallic collectibles.',
          },
          {
            q: 'How do I activate Lifetime VIP Membership?',
            a: 'Go to the Upgrade tab, transfer via Nagad or Binance, and submit your Transaction ID and screenshot for instant activation.',
          },
        ].map((faq, idx) => (
          <div key={idx} className="rounded-2xl surface-inset overflow-hidden border border-purple-300/15">
            <button
              type="button"
              onClick={() => setOpenFaqIndex(openFaqIndex === idx ? null : idx)}
              className="w-full p-3.5 text-left font-display text-xs font-bold text-white flex items-center justify-between cursor-pointer"
            >
              <span>{faq.q}</span>
              <ChevronRight
                className={`w-4 h-4 text-[#B7AEDB] transition-transform ${openFaqIndex === idx ? 'rotate-90 text-pink-300' : ''}`}
              />
            </button>
            {openFaqIndex === idx && (
              <div className="px-3.5 pb-3.5 text-xs text-[#B7AEDB] border-t border-purple-200/10 pt-2 leading-relaxed">
                {faq.a}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Report a Problem Form */}
      <div className="p-4 rounded-2xl surface-inset space-y-3 border border-purple-300/20">
        <div className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 text-pink-400" /> Report a Problem / Support Ticket
        </div>

        {successMsg ? (
          <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold flex items-center gap-2 animate-page-enter">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> Support ticket submitted successfully! Persisted securely to Firestore.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {errorMsg && <div className="text-xs text-red-400 font-semibold">{errorMsg}</div>}
            <div>
              <label className="block text-[11px] font-semibold text-[#B7AEDB] mb-1">Problem Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                className="w-full px-3 py-2 rounded-xl bg-[#130C29] border border-purple-300/20 text-white text-xs focus:outline-none focus:border-purple-400"
              >
                <option value="Technical Issue">Technical Issue</option>
                <option value="Signal Discrepancy">Signal Discrepancy</option>
                <option value="Account & Billing">Account &amp; Billing</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#B7AEDB] mb-1">Description (min 10 chars)</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your issue in detail..."
                className="w-full px-3 py-2 rounded-xl bg-[#130C29] border border-purple-300/20 text-white text-xs focus:outline-none focus:border-purple-400 resize-none"
                required
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="cursor-pointer text-[11px] text-pink-300 hover:underline flex items-center gap-1.5">
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                <span>{screenshotName ? `Attached: ${screenshotName}` : '+ Attach Screenshot'}</span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 text-white font-bold text-xs shadow-md hover:opacity-90 disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                {submitting ? 'Submitting...' : <><Send className="w-3.5 h-3.5" /> Submit Ticket</>}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Submitted Tickets History */}
      {tickets.length > 0 && (
        <div className="space-y-2 pt-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#B7AEDB] px-1">
            Your Recent Tickets
          </div>
          {tickets.map((t) => (
            <div key={t.id} className="p-3 rounded-xl surface-inset border border-purple-300/15 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white">{t.category}</span>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${t.status === 'RESOLVED' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                  {t.status}
                </span>
              </div>
              <div className="text-[11px] text-[#B7AEDB] truncate">{t.description}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
