import React from 'react';

interface FlagProps {
  code: string;
  className?: string;
}

const SingleFlag: React.FC<FlagProps> = ({ code, className = '' }) => {
  const c = code.toUpperCase();

  const renderSvg = () => {
    switch (c) {
      case 'USD':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#B22234" />
            <rect y="3.5" width="24" height="2.5" fill="#FFFFFF" />
            <rect y="8.5" width="24" height="2.5" fill="#FFFFFF" />
            <rect y="13.5" width="24" height="2.5" fill="#FFFFFF" />
            <rect y="18.5" width="24" height="2.5" fill="#FFFFFF" />
            <rect width="12" height="12" fill="#3C3B6E" />
            <circle cx="3.5" cy="3.5" r="0.9" fill="#FFFFFF" />
            <circle cx="8" cy="3.5" r="0.9" fill="#FFFFFF" />
            <circle cx="5.7" cy="6" r="0.9" fill="#FFFFFF" />
            <circle cx="3.5" cy="8.5" r="0.9" fill="#FFFFFF" />
            <circle cx="8" cy="8.5" r="0.9" fill="#FFFFFF" />
          </svg>
        );
      case 'EUR':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#003399" />
            <circle cx="12" cy="5.5" r="1.1" fill="#FFCC00" />
            <circle cx="12" cy="18.5" r="1.1" fill="#FFCC00" />
            <circle cx="5.5" cy="12" r="1.1" fill="#FFCC00" />
            <circle cx="18.5" cy="12" r="1.1" fill="#FFCC00" />
            <circle cx="7.4" cy="7.4" r="1.1" fill="#FFCC00" />
            <circle cx="16.6" cy="7.4" r="1.1" fill="#FFCC00" />
            <circle cx="7.4" cy="16.6" r="1.1" fill="#FFCC00" />
            <circle cx="16.6" cy="16.6" r="1.1" fill="#FFCC00" />
          </svg>
        );
      case 'GBP':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#012169" />
            <path d="M0 0L24 24M24 0L0 24" stroke="#FFFFFF" strokeWidth="4" />
            <path d="M0 0L24 24M24 0L0 24" stroke="#C8102E" strokeWidth="2" />
            <path d="M12 0V24M0 12H24" stroke="#FFFFFF" strokeWidth="6" />
            <path d="M12 0V24M0 12H24" stroke="#C8102E" strokeWidth="3.2" />
          </svg>
        );
      case 'JPY':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#FFFFFF" />
            <circle cx="12" cy="12" r="5.5" fill="#BC002D" />
          </svg>
        );
      case 'CHF':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#D52B1E" />
            <rect x="10" y="5.5" width="4" height="13" rx="0.6" fill="#FFFFFF" />
            <rect x="5.5" y="10" width="13" height="4" rx="0.6" fill="#FFFFFF" />
          </svg>
        );
      case 'CAD':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#FFFFFF" />
            <rect width="6.5" height="24" fill="#D80621" />
            <rect x="17.5" width="6.5" height="24" fill="#D80621" />
            <path d="M12 6.5L13.4 9.6L16.3 9L14.3 11.7L15.4 13.5L12.6 13.2V17H11.4V13.2L8.6 13.5L9.7 11.7L7.7 9L10.6 9.6Z" fill="#D80621" />
          </svg>
        );
      case 'AUD':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#00008B" />
            <rect width="12" height="12" fill="#012169" />
            <path d="M0 0L12 12M12 0L0 12" stroke="#FFFFFF" strokeWidth="2.2" />
            <path d="M6 0V12M0 6H12" stroke="#FFFFFF" strokeWidth="3" />
            <path d="M6 0V12M0 6H12" stroke="#C8102E" strokeWidth="1.6" />
            <circle cx="17.5" cy="7.5" r="1.2" fill="#FFFFFF" />
            <circle cx="19" cy="13.5" r="1.2" fill="#FFFFFF" />
            <circle cx="15" cy="17.5" r="1.4" fill="#FFFFFF" />
          </svg>
        );
      case 'NZD':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#00247D" />
            <path d="M0 0L12 12M12 0L0 12" stroke="#FFFFFF" strokeWidth="2" />
            <path d="M6 0V12M0 6H12" stroke="#FFFFFF" strokeWidth="2.8" />
            <path d="M6 0V12M0 6H12" stroke="#CC142B" strokeWidth="1.5" />
            <circle cx="17.5" cy="7.5" r="1.3" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.5" />
            <circle cx="19" cy="14" r="1.3" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.5" />
            <circle cx="15.5" cy="18" r="1.3" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.5" />
          </svg>
        );
      case 'BRL':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#009B3A" />
            <polygon points="12,3.5 20.5,12 12,20.5 3.5,12" fill="#FEDF00" />
            <circle cx="12" cy="12" r="4.2" fill="#002776" />
          </svg>
        );
      case 'BDT':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#006A4E" />
            <circle cx="11" cy="12" r="5.5" fill="#F42A41" />
          </svg>
        );
      case 'INR':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="8" fill="#FF9933" />
            <rect y="8" width="24" height="8" fill="#FFFFFF" />
            <rect y="16" width="24" height="8" fill="#138808" />
            <circle cx="12" cy="12" r="2.6" fill="none" stroke="#000080" strokeWidth="1.2" />
          </svg>
        );
      case 'PKR':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#01411C" />
            <rect width="6.5" height="24" fill="#FFFFFF" />
            <circle cx="15" cy="12" r="4.5" fill="#FFFFFF" />
            <circle cx="16.4" cy="11.2" r="3.8" fill="#01411C" />
          </svg>
        );
      case 'TRY':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#E30A17" />
            <circle cx="10.5" cy="12" r="4.8" fill="#FFFFFF" />
            <circle cx="12" cy="12" r="3.8" fill="#E30A17" />
            <circle cx="15.8" cy="12" r="1.4" fill="#FFFFFF" />
          </svg>
        );
      case 'ZAR':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="12" fill="#E03C31" />
            <rect y="12" width="24" height="12" fill="#001489" />
            <polygon points="0,0 13,12 0,24" fill="#007749" />
            <polygon points="0,4 8.5,12 0,20" fill="#000000" />
          </svg>
        );
      case 'IDR':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="12" fill="#FF0000" />
            <rect y="12" width="24" height="12" fill="#FFFFFF" />
          </svg>
        );
      case 'ARS':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="8" fill="#74ACDF" />
            <rect y="8" width="24" height="8" fill="#FFFFFF" />
            <rect y="16" width="24" height="8" fill="#74ACDF" />
            <circle cx="12" cy="12" r="2.7" fill="#F6B40E" />
          </svg>
        );
      case 'MXN':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="8" height="24" fill="#006847" />
            <rect x="8" width="8" height="24" fill="#FFFFFF" />
            <rect x="16" width="8" height="24" fill="#CE1126" />
            <circle cx="12" cy="12" r="2.2" fill="#8B5A2B" />
          </svg>
        );
      default:
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#4C1D95" />
            <text
              x="12"
              y="15.5"
              textAnchor="middle"
              fill="#F8F7FC"
              fontSize="9"
              fontWeight="700"
            >
              {c.slice(0, 2)}
            </text>
          </svg>
        );
    }
  };

  return (
    <div
      className={`w-[22px] h-[22px] rounded-full overflow-hidden border border-white/25 shadow-sm shrink-0 ${className}`}
    >
      {renderSvg()}
    </div>
  );
};

export const PairFlags: React.FC<{ pair: string }> = ({ pair }) => {
  const clean = pair.replace(/\s+OTC$/i, '').trim();
  if (!clean.includes('/')) {
    return (
      <div className="flex items-center -space-x-2 shrink-0" aria-hidden="true">
        <SingleFlag code={clean || 'OTC'} className="z-10" />
      </div>
    );
  }
  const [base = 'EUR', quote = 'USD'] = clean.split('/');
  return (
    <div className="flex items-center -space-x-2 shrink-0" aria-hidden="true">
      <SingleFlag code={base} className="z-10" />
      <SingleFlag code={quote} className="z-20" />
    </div>
  );
};
