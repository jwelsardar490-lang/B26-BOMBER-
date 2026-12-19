import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, ExternalLink, MessageCircle, QrCode, X } from 'lucide-react';

export const TELEGRAM_CONTACT_URL = 'https://t.me/contact/1797359044:0kHX4TgtbHBd2KzY';
export const TELEGRAM_QR_IMAGE = '/assets/aistudio/IMG_20261216_001910_895_a88ae260.png';
export const WHATSAPP_CONTACT_URL = 'https://wa.me/8801301182634';

export const TelegramIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M21.93 3.24a1.25 1.25 0 0 0-1.35-.2L2.46 10.67c-.96.4-.94 1.77.04 2.13l4.64 1.7 1.76 5.45c.26.8 1.29 1.05 1.9.45l2.63-2.62 4.86 3.55c.72.52 1.74.14 1.94-.73l3.18-15.93c.12-.57-.09-1.15-.48-1.43ZM9.4 13.78l8.84-5.73c.2-.13.42.14.24.3l-7.24 6.66a1.1 1.1 0 0 0-.34.63l-.3 2.58c-.03.24-.38.26-.45.03l-1.1-3.44a.9.9 0 0 1 .35-1.03Z" />
  </svg>
);

export const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12.04 2C6.54 2 2.08 6.46 2.08 11.96c0 1.95.56 3.84 1.63 5.46L2.02 22l4.71-1.64a9.92 9.92 0 0 0 5.31 1.54h.01c5.5 0 9.95-4.46 9.95-9.96C22 6.46 17.54 2 12.04 2Zm5.8 14.12c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.14.11-1.84-.11-.43-.14-.98-.32-1.68-.62-2.96-1.28-4.89-4.27-5.04-4.47-.15-.2-1.2-1.6-1.2-3.06 0-1.45.76-2.16 1.03-2.46.27-.3.59-.37.78-.37.2 0 .39 0 .56.01.18.01.42-.07.66.5.24.59.83 2.03.9 2.18.08.15.13.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.18.3.78 1.28 1.67 2.08 1.15 1.02 2.12 1.34 2.42 1.49.3.15.47.12.64-.08.18-.2.74-.86.94-1.16.2-.3.39-.25.66-.15.27.1 1.72.81 2.02.96.3.15.49.22.56.35.08.12.08.71-.17 1.39Z" />
  </svg>
);

/**
 * Shown ONLY on the Login Page (AuthModal) per user request.
 */
export const LoginWhatsAppButton: React.FC = () => {
  return (
    <a
      href={WHATSAPP_CONTACT_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contact on WhatsApp"
      title="WhatsApp Support"
      className="morph-btn morph-special fixed bottom-5 right-5 z-40 h-13 w-13 rounded-full flex items-center justify-center cursor-pointer"
    >
      <WhatsAppIcon className="w-6 h-6 text-[#4ADE80]" />
    </a>
  );
};

/**
 * Shown INSIDE the authenticated website (never on Login Page).
 * Clicking opens Telegram Connect with both QR code and direct account link.
 */
export const FloatingTelegramWidget: React.FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Connect on Telegram"
        title="Telegram Contact"
        className="morph-btn morph-primary fixed bottom-[88px] left-4 md:bottom-6 md:left-6 z-30 h-12 w-12 rounded-full flex items-center justify-center cursor-pointer"
      >
        <TelegramIcon className="w-5 h-5 text-cyan-300" />
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Connect on Telegram"
            onClick={() => setOpen(false)}
          >
            <div
              className="surface-card-highlight rounded-3xl w-full max-w-[330px] p-5 space-y-4 text-center animate-page-enter relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Telegram dialog"
                className="morph-btn morph-secondary absolute top-3.5 right-3.5 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-[#E9D5FF]" />
              </button>

              <div className="flex items-center justify-center gap-2 pt-1">
                <span className="w-9 h-9 rounded-full morph-btn morph-primary flex items-center justify-center">
                  <TelegramIcon className="w-4 h-4 text-cyan-300" />
                </span>
                <div className="text-left">
                  <h2 className="font-display text-base font-extrabold text-[#F8F7FC] text-3d leading-tight">
                    Telegram Contact
                  </h2>
                  <p className="text-[11px] text-[#B7AEDB]">Scan QR or tap below to add</p>
                </div>
              </div>

              <div className="mx-auto w-52 h-52 rounded-2xl bg-white p-2 shadow-inner overflow-hidden flex items-center justify-center">
                <img
                  src={TELEGRAM_QR_IMAGE}
                  alt="Telegram Account QR Code"
                  className="w-full h-full object-cover object-center scale-[1.28]"
                />
              </div>

              <a
                href={TELEGRAM_CONTACT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="morph-btn morph-primary w-full rounded-full py-2 pl-5 pr-2 flex items-center justify-between gap-2 font-display text-sm font-bold text-white cursor-pointer"
              >
                <span className="morph-btn-label inline-flex items-center justify-center gap-2 flex-1">
                  <TelegramIcon className="w-4 h-4 text-cyan-300" />
                  <span>Add on Telegram</span>
                </span>
                <span className="morph-orb w-8 h-8" aria-hidden="true">
                  <ArrowRight className="morph-arrow w-4 h-4 text-white" />
                </span>
              </a>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

/**
 * Shown at the very bottom of the Upgrade menu with BOTH Telegram & WhatsApp links + Telegram QR.
 */
export const UpgradeSupportSection: React.FC = () => {
  const [showQr, setShowQr] = useState(false);

  return (
    <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-purple-300/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#241848] border border-purple-200/20 flex items-center justify-center text-[#C084FC] shrink-0">
            <MessageCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold text-[#F8F7FC] text-3d truncate">
              Direct Support &amp; Contact
            </h2>
            <p className="text-[11px] text-[#9892B8] truncate">
              Connect via Telegram or WhatsApp for assistance
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowQr((v) => !v)}
          className="morph-btn morph-secondary pl-3.5 pr-1.5 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <span className="morph-btn-label inline-flex items-center gap-1.5">
            <QrCode className="w-3.5 h-3.5 text-[#E879F9]" />
            <span>{showQr ? 'Hide QR' : 'Telegram QR'}</span>
          </span>
          <span className="morph-orb w-5 h-5" aria-hidden="true">
            <ArrowRight className="morph-arrow w-3 h-3 text-white" />
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a
          href={TELEGRAM_CONTACT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="morph-btn morph-primary rounded-full pl-4 pr-2 py-2 flex items-center justify-between gap-2 font-display text-sm font-bold text-white cursor-pointer"
        >
          <span className="morph-btn-label inline-flex items-center justify-center gap-2 flex-1">
            <TelegramIcon className="w-4 h-4 text-cyan-300 shrink-0" />
            <span>Telegram</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
          </span>
          <span className="morph-orb w-8 h-8" aria-hidden="true">
            <ArrowRight className="morph-arrow w-4 h-4 text-white" />
          </span>
        </a>

        <a
          href={WHATSAPP_CONTACT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="morph-btn morph-special rounded-full pl-4 pr-2 py-2 flex items-center justify-between gap-2 font-display text-sm font-bold text-white cursor-pointer"
        >
          <span className="morph-btn-label inline-flex items-center justify-center gap-2 flex-1">
            <WhatsAppIcon className="w-4 h-4 text-[#4ADE80] shrink-0" />
            <span>WhatsApp</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
          </span>
          <span className="morph-orb w-8 h-8" aria-hidden="true">
            <ArrowRight className="morph-arrow w-4 h-4 text-white" />
          </span>
        </a>
      </div>

      {showQr && (
        <div className="surface-inset rounded-2xl p-4 flex flex-col items-center gap-2.5 animate-page-enter">
          <div className="w-44 h-44 rounded-2xl bg-white p-1.5 overflow-hidden flex items-center justify-center shadow-md">
            <img
              src={TELEGRAM_QR_IMAGE}
              alt="Telegram QR Code"
              className="w-full h-full object-cover object-center scale-[1.28]"
            />
          </div>
          <span className="text-[11px] text-[#B7AEDB]">
            Scan with Telegram camera or tap Telegram above
          </span>
        </div>
      )}
    </section>
  );
};
