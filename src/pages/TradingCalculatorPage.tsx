import React, { useState } from 'react';
import {
  Calculator,
  ArrowLeft,
  Sliders,
  TrendingUp,
  RotateCcw,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  AlertTriangle,
  ArrowLeftRight,
} from 'lucide-react';
import { UserProfile } from '../types';
import { usePlatform } from '../context/PlatformContext';
import { useTheme } from '../context/ThemeContext';

interface TradingCalculatorPageProps {
  user: UserProfile;
  onBack: () => void;
}

export const TradingCalculatorPage: React.FC<TradingCalculatorPageProps> = ({ onBack }) => {
  const { isGoldvest } = usePlatform();
  const { theme } = useTheme();
  const isLightSurface = isGoldvest ? theme !== 'dark' : theme === 'light';

  const [balance, setBalance] = useState<string>('1000');
  const [riskPct, setRiskPct] = useState<string>('2');
  const [entry, setEntry] = useState<string>('1.0540');
  const [stopLoss, setStopLoss] = useState<string>('1.0510');
  const [takeProfit, setTakeProfit] = useState<string>('1.0630');
  const [direction, setDirection] = useState<'BUY' | 'SELL'>('BUY');
  const [marketType, setMarketType] = useState<'FOREX' | 'CRYPTO'>('FOREX');

  const balanceNum = Math.max(0, parseFloat(balance) || 0);
  const riskPctNum = Math.max(0.1, parseFloat(riskPct) || 0);
  const entryNum = parseFloat(entry) || 0;
  const slNum = parseFloat(stopLoss) || 0;
  const tpNum = parseFloat(takeProfit) || 0;

  const riskAmountUsd = (balanceNum * riskPctNum) / 100;
  const pipMultiplier = marketType === 'FOREX' ? 10000 : 1;
  const pipRisk = Math.abs(entryNum - slNum) * pipMultiplier;
  const pipReward = Math.abs(tpNum - entryNum) * pipMultiplier;
  const rrr = pipRisk > 0 ? (pipReward / pipRisk).toFixed(2) : '0.00';
  const rewardAmountUsd = pipRisk > 0 ? riskAmountUsd * (pipReward / pipRisk) : 0;
  const suggestedLots = pipRisk > 0 ? (riskAmountUsd / (pipRisk * 10)).toFixed(2) : '0.00';

  const rrrRatioNum = parseFloat(rrr) || 0;
  const isHealthyRrr = rrrRatioNum >= 1.5;

  const rewardShare =
    pipRisk + pipReward > 0
      ? Math.min(92, Math.max(8, (pipReward / (pipRisk + pipReward)) * 100))
      : 50;
  const arcTotal = 204;
  const arcFill = (rewardShare / 100) * arcTotal;

  const handlePresetRisk = (pct: number) => {
    setRiskPct(pct.toString());
  };

  const handlePresetBalance = (amt: number) => {
    setBalance(amt.toString());
  };

  const handleFlipDirection = () => {
    setDirection((prev) => (prev === 'BUY' ? 'SELL' : 'BUY'));
    setStopLoss(takeProfit);
    setTakeProfit(stopLoss);
  };

  const handleReset = () => {
    setBalance('1000');
    setRiskPct('2');
    setEntry('1.0540');
    setStopLoss('1.0510');
    setTakeProfit('1.0630');
    setDirection('BUY');
  };

  const activeSegmentClass = isGoldvest
    ? 'bg-gradient-to-r from-[#8B5E14] via-[#A6741D] to-[#744C0D] text-[#FFFBEB] shadow-[0_6px_16px_rgba(120,53,15,0.34),inset_0_1px_0_rgba(255,248,220,0.45)] border border-[#F5D78E]/50'
    : 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white shadow-[0_6px_16px_rgba(124,58,237,0.42),inset_0_1px_0_rgba(255,255,255,0.35)] border border-white/30';

  const headerEmblemClass = isGoldvest
    ? 'bg-gradient-to-br from-[#9C6C1B] via-[#C6932E] to-[#6B460B] text-[#FFFBEB] border border-[#F5DC93]/60 shadow-[0_8px_18px_rgba(120,53,15,0.32)]'
    : 'bg-gradient-to-br from-[#7C3AED] via-[#9333EA] to-[#EC4899] text-white border border-white/35 shadow-[0_8px_18px_rgba(124,58,237,0.45)]';

  const dividerClass = isGoldvest
    ? isLightSurface
      ? 'border-[#B45309]/15'
      : 'border-[#FDE68A]/20'
    : isLightSurface
      ? 'border-slate-200/80'
      : 'border-purple-200/15';

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-2 pb-28 md:pb-12 space-y-5 animate-page-enter">
      {/* Compact 3D Glass Page Header */}
      <div className={`flex items-center justify-between gap-3 pb-4 border-b ${dividerClass}`}>
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="morph-btn morph-secondary w-11 h-11 rounded-2xl flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${headerEmblemClass}`}
            >
              <Calculator className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#F8F7FC] tracking-tight truncate">
                Trading Calculator
              </h1>
              <div className="text-xs text-[#B7AEDB] font-medium truncate">
                Position sizing · Risk-to-reward precision
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="morph-btn morph-secondary px-3.5 h-10 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>

      {/* Mode & Side Tactile Toolbar */}
      <div className="surface-card rounded-3xl p-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="surface-inset p-1 rounded-2xl flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMarketType('FOREX')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              marketType === 'FOREX'
                ? activeSegmentClass
                : 'text-[#B7AEDB] hover:text-[#F8F7FC]'
            }`}
          >
            Forex Majors
          </button>
          <button
            type="button"
            onClick={() => setMarketType('CRYPTO')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              marketType === 'CRYPTO'
                ? activeSegmentClass
                : 'text-[#B7AEDB] hover:text-[#F8F7FC]'
            }`}
          >
            Crypto Volatile
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDirection('BUY')}
            className={`min-h-[40px] px-4 py-1.5 rounded-2xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              direction === 'BUY'
                ? 'bg-gradient-to-r from-[#059669] to-[#0D9488] text-white shadow-[0_8px_18px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(255,255,255,0.4)] border border-emerald-300/45'
                : 'surface-inset text-[#B7AEDB] hover:text-[#F8F7FC]'
            }`}
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>BUY</span>
          </button>
          <button
            type="button"
            onClick={() => setDirection('SELL')}
            className={`min-h-[40px] px-4 py-1.5 rounded-2xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              direction === 'SELL'
                ? 'bg-gradient-to-r from-[#E11D48] to-[#BE123C] text-white shadow-[0_8px_18px_rgba(225,29,72,0.35),inset_0_1px_0_rgba(255,255,255,0.4)] border border-rose-300/45'
                : 'surface-inset text-[#B7AEDB] hover:text-[#F8F7FC]'
            }`}
          >
            <ArrowDownRight className="w-4 h-4" />
            <span>SELL</span>
          </button>
          <button
            type="button"
            onClick={handleFlipDirection}
            title="Swap SL & TP and flip side"
            aria-label="Swap Stop Loss and Take Profit"
            className="surface-inset w-10 h-10 rounded-2xl flex items-center justify-center text-[#B7AEDB] hover:text-[#F8F7FC] cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Asymmetric Split Instrument Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Output Instrument Console (5 cols — Elevated Focal Card) */}
        <div className="lg:col-span-5 lg:order-2 surface-card-highlight rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp
                className={`w-4.5 h-4.5 ${
                  isGoldvest ? 'text-[#92400E]' : 'text-[#C084FC]'
                }`}
              />
              <h2 className="font-display text-sm sm:text-base font-extrabold text-[#F8F7FC]">
                Position Output
              </h2>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                isHealthyRrr ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {isHealthyRrr ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              <span>{isHealthyRrr ? 'Optimal 1:' + rrr : 'Low 1:' + rrr}</span>
            </span>
          </div>

          {/* Radial SVG Arc + Tabular Lot Readout */}
          <div className="flex flex-col items-center justify-center py-2">
            <div className="relative w-52 h-32 flex items-end justify-center">
              <svg viewBox="0 0 180 105" className="w-full h-full overflow-visible" aria-hidden="true">
                <path
                  d="M 25 90 A 65 65 0 0 1 155 90"
                  fill="none"
                  stroke={isGoldvest ? 'rgba(146, 64, 14, 0.22)' : 'rgba(192, 132, 252, 0.2)'}
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d="M 25 90 A 65 65 0 0 1 155 90"
                  fill="none"
                  stroke={isHealthyRrr ? '#10B981' : isGoldvest ? '#B45309' : '#F59E0B'}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={`${arcFill} ${arcTotal}`}
                />
              </svg>
              <div className="absolute inset-x-0 bottom-1 text-center">
                <div className="text-[11px] font-bold uppercase tracking-widest text-[#B7AEDB]">
                  Lot Size
                </div>
                <div className="font-mono-tabular text-4xl font-black text-[#F8F7FC] tracking-tight leading-none mt-1">
                  {suggestedLots}
                </div>
              </div>
            </div>
          </div>

          {/* Risk vs Target Hairline Split */}
          <div className={`grid grid-cols-2 divide-x pt-4 border-t ${dividerClass} ${
            isGoldvest ? 'divide-[#B45309]/20' : 'divide-purple-200/15'
          }`}>
            <div className="pr-4 space-y-1">
              <div className="text-[11px] font-semibold text-[#B7AEDB]">Max Risk</div>
              <div className="font-mono-tabular text-xl font-extrabold text-rose-400">
                -${riskAmountUsd.toFixed(2)}
              </div>
              <div className="font-mono-tabular text-[11px] text-[#B7AEDB]">
                {pipRisk.toFixed(0)} {marketType === 'FOREX' ? 'pips' : 'pts'}
              </div>
            </div>

            <div className="pl-4 space-y-1 text-right">
              <div className="text-[11px] font-semibold text-[#B7AEDB]">Target Return</div>
              <div className="font-mono-tabular text-xl font-extrabold text-emerald-400">
                +${rewardAmountUsd.toFixed(2)}
              </div>
              <div className="font-mono-tabular text-[11px] text-[#B7AEDB]">
                {pipReward.toFixed(0)} {marketType === 'FOREX' ? 'pips' : 'pts'}
              </div>
            </div>
          </div>

          {/* Balance Split Meter */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono-tabular">
              <span className="text-[#B7AEDB]">Risk 1u</span>
              <span className="font-extrabold text-[#F8F7FC]">R:R 1 : {rrr}</span>
              <span className="text-[#B7AEDB]">Reward {rrr}u</span>
            </div>
            <div className="h-2 w-full rounded-full surface-inset overflow-hidden flex">
              <div
                className="bg-rose-500 h-full transition-all duration-300"
                style={{ width: `${Math.max(8, 100 - rewardShare)}%` }}
              />
              <div
                className="bg-emerald-500 h-full transition-all duration-300"
                style={{ width: `${rewardShare}%` }}
              />
            </div>
          </div>
        </div>

        {/* Parameters Input Console (7 cols) */}
        <div className="lg:col-span-7 lg:order-1 surface-card rounded-3xl p-5 sm:p-6 space-y-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-purple-200/10">
            <div className="flex items-center gap-2">
              <Sliders className={`w-4 h-4 ${isGoldvest ? 'text-[#B45309]' : 'text-[#C084FC]'}`} />
              <h2 className="font-display text-sm sm:text-base font-extrabold text-[#F8F7FC]">
                Risk Parameters
              </h2>
            </div>
            <span className="font-mono-tabular text-xs font-bold text-[#B7AEDB]">
              {direction} · {marketType}
            </span>
          </div>

          {/* Balance Input + Preset Strip */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="calc-balance"
                className="text-xs font-bold text-[#F8F7FC]"
              >
                Account Balance (USD)
              </label>
              <div className="flex items-center gap-1.5">
                {[500, 1000, 5000, 10000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handlePresetBalance(amt)}
                    className={`min-h-[30px] px-2.5 py-1 rounded-xl font-mono-tabular text-[11px] font-bold cursor-pointer transition-all ${
                      balanceNum === amt
                        ? activeSegmentClass
                        : 'surface-inset text-[#B7AEDB] hover:text-[#F8F7FC]'
                    }`}
                  >
                    ${amt >= 1000 ? `${amt / 1000}k` : amt}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono-tabular text-sm font-extrabold text-[#B7AEDB]">
                $
              </span>
              <input
                id="calc-balance"
                type="number"
                inputMode="decimal"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                placeholder="1000"
                className="w-full h-12 pl-9 pr-4 rounded-2xl surface-inset text-[#F8F7FC] font-mono-tabular text-base font-bold focus:outline-none focus:ring-2 focus:ring-amber-400/50 transition-all"
              />
            </div>
          </div>

          {/* Risk Percentage Input + Tactile Slider */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="calc-risk"
                className="text-xs font-bold text-[#F8F7FC]"
              >
                Risk per Trade (%)
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 5].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handlePresetRisk(pct)}
                    className={`min-h-[30px] px-2.5 py-1 rounded-xl font-mono-tabular text-[11px] font-bold cursor-pointer transition-all ${
                      riskPctNum === pct
                        ? activeSegmentClass
                        : 'surface-inset text-[#B7AEDB] hover:text-[#F8F7FC]'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-[1fr_110px] items-center gap-3">
              <input
                type="range"
                aria-label="Risk percentage slider"
                min="0.5"
                max="10"
                step="0.5"
                value={Math.min(10, Math.max(0.5, riskPctNum))}
                onChange={(e) => setRiskPct(e.target.value)}
                className="w-full accent-amber-500 cursor-pointer h-2"
              />
              <div className="relative">
                <input
                  id="calc-risk"
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  value={riskPct}
                  onChange={(e) => setRiskPct(e.target.value)}
                  className="w-full h-11 pl-3 pr-7 rounded-2xl surface-inset text-[#F8F7FC] font-mono-tabular text-sm font-bold text-right focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-[#B7AEDB]">
                  %
                </span>
              </div>
            </div>
          </div>

          {/* 3-Column Price Levels */}
          <div className="grid grid-cols-3 gap-3 pt-1">
            <div className="space-y-1.5">
              <label
                htmlFor="calc-entry"
                className="block text-[11px] font-bold text-[#B7AEDB]"
              >
                Entry
              </label>
              <input
                id="calc-entry"
                type="number"
                inputMode="decimal"
                step="0.0001"
                value={entry}
                onChange={(e) => setEntry(e.target.value)}
                className="w-full h-11 px-2.5 rounded-2xl surface-inset text-[#F8F7FC] font-mono-tabular text-xs sm:text-sm font-bold text-center focus:outline-none focus:ring-2 focus:ring-amber-400/50"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="calc-sl"
                className="block text-[11px] font-bold text-rose-400"
              >
                Stop Loss
              </label>
              <input
                id="calc-sl"
                type="number"
                inputMode="decimal"
                step="0.0001"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                className="w-full h-11 px-2.5 rounded-2xl surface-inset border border-rose-400/35 text-[#F8F7FC] font-mono-tabular text-xs sm:text-sm font-bold text-center focus:outline-none focus:ring-2 focus:ring-rose-400/50"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="calc-tp"
                className="block text-[11px] font-bold text-emerald-400"
              >
                Take Profit
              </label>
              <input
                id="calc-tp"
                type="number"
                inputMode="decimal"
                step="0.0001"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                className="w-full h-11 px-2.5 rounded-2xl surface-inset border border-emerald-400/35 text-[#F8F7FC] font-mono-tabular text-xs sm:text-sm font-bold text-center focus:outline-none focus:ring-2 focus:ring-emerald-400/50"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
