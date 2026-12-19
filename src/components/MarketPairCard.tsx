import React from 'react';
import { Check } from 'lucide-react';
import { PairFlags } from './CurrencyFlags';
import type { QuantexPair } from '../services/quantexService';

interface MarketPairCardProps {
  pair: QuantexPair;
  isSelected: boolean;
  onSelect: (pair: QuantexPair) => void;
  marketTag: 'OTC' | 'Real' | 'Live';
}

const MarketPairCardBase: React.FC<MarketPairCardProps> = ({
  pair,
  isSelected,
  onSelect,
  marketTag,
}) => {
  const statusLabel = pair.open
    ? pair.payout > 0
      ? `${pair.payout}% payout`
      : pair.market === 'live'
        ? 'QUANTEX Live'
        : 'Open'
    : 'Closed';

  return (
    <button
      type="button"
      onClick={() => onSelect(pair)}
      aria-pressed={isSelected}
      className={`market-glass-card rounded-2xl px-3 sm:px-3.5 py-2.5 min-h-[60px] w-full flex items-center justify-between gap-2 cursor-pointer text-left select-none ${
        isSelected ? 'market-glass-card-selected' : ''
      } ${!pair.open ? 'opacity-60' : ''}`}
    >
      <span className="market-glass-sheen" aria-hidden="true" />

      <div className="relative z-10 flex items-center gap-2 min-w-0 flex-1">
        <PairFlags pair={pair.displayLabel} />
        <div className="min-w-0 flex-1">
          <div className="font-display text-xs sm:text-[13px] font-bold text-[#F8F7FC] truncate leading-tight">
            {pair.displayLabel}
          </div>
          <div className="text-[10px] text-[#9B8FC7] truncate mt-0.5 leading-tight font-medium">
            {statusLabel}
          </div>
        </div>
      </div>

      <div className="relative z-10 flex flex-col items-end justify-center gap-1 shrink-0">
        {isSelected && (
          <span
            className="w-4.5 h-4.5 rounded-full bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 border border-white/80 text-white flex items-center justify-center shadow-[0_0_12px_rgba(56,189,248,0.75)]"
            aria-hidden="true"
          >
            <Check className="w-2.5 h-2.5 stroke-[3]" />
          </span>
        )}
        <span className="px-2 py-0.5 rounded-full bg-[#160D2E]/80 border border-white/15 text-[9px] font-semibold tracking-wide text-[#B7AEDB] leading-none">
          {marketTag}
        </span>
      </div>
    </button>
  );
};

export const MarketPairCard = React.memo(MarketPairCardBase);
