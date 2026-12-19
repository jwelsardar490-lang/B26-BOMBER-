import React, { useState } from 'react';
import { Calculator, ShieldCheck } from 'lucide-react';

export const SidebarCalculatorView: React.FC = () => {
  const [balance, setBalance] = useState<string>('1000');
  const [riskPct, setRiskPct] = useState<string>('2');
  const [entry, setEntry] = useState<string>('1.0540');
  const [stopLoss, setStopLoss] = useState<string>('1.0510');
  const [takeProfit, setTakeProfit] = useState<string>('1.0620');

  const balanceNum = parseFloat(balance) || 0;
  const riskPctNum = parseFloat(riskPct) || 0;
  const entryNum = parseFloat(entry) || 0;
  const slNum = parseFloat(stopLoss) || 0;
  const tpNum = parseFloat(takeProfit) || 0;

  const riskAmountUsd = (balanceNum * riskPctNum) / 100;
  const pipRisk = Math.abs(entryNum - slNum);
  const pipReward = Math.abs(tpNum - entryNum);
  const rrr = pipRisk > 0 ? (pipReward / pipRisk).toFixed(2) : '0.00';
  const suggestedLots = pipRisk > 0 ? (riskAmountUsd / (pipRisk * 10000)).toFixed(2) : '0.00';

  return (
    <div className="space-y-4 animate-page-enter">
      <div className="p-4 rounded-2xl surface-inset space-y-3 border border-purple-300/20">
        <div className="text-xs font-bold uppercase tracking-wider text-[#B7AEDB] flex items-center gap-1.5">
          <Calculator className="w-3.5 h-3.5 text-blue-400" /> Risk &amp; Position Parameters
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[#B7AEDB] mb-1">
              Account Balance ($)
            </label>
            <input
              type="number"
              inputMode="decimal"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#130C29] border border-purple-300/20 text-white font-mono-tabular text-sm focus:outline-none focus:border-purple-400"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#B7AEDB] mb-1">
              Risk Tolerance (%)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              value={riskPct}
              onChange={(e) => setRiskPct(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#130C29] border border-purple-300/20 text-white font-mono-tabular text-sm focus:outline-none focus:border-purple-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <div>
            <label className="block text-[10px] font-semibold text-[#B7AEDB] mb-1">Entry Price</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.0001"
              value={entry}
              onChange={(e) => setEntry(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-[#130C29] border border-purple-300/20 text-white font-mono-tabular text-xs focus:outline-none focus:border-purple-400"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold text-[#B7AEDB] mb-1">Stop Loss</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.0001"
              value={stopLoss}
              onChange={(e) => setStopLoss(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-[#130C29] border border-purple-300/20 text-white font-mono-tabular text-xs focus:outline-none focus:border-purple-400"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold text-[#B7AEDB] mb-1">Take Profit</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.0001"
              value={takeProfit}
              onChange={(e) => setTakeProfit(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-[#130C29] border border-purple-300/20 text-white font-mono-tabular text-xs focus:outline-none focus:border-purple-400"
            />
          </div>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-950/50 to-purple-950/50 border border-blue-400/30 space-y-3.5 shadow-lg">
        <div className="flex items-center justify-between border-b border-blue-400/20 pb-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-300">
            Live Calculation Results
          </span>
          <span className="text-[10px] font-mono-tabular text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-400/30 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> Real-time
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-black/35 border border-white/5">
            <div className="text-[10px] uppercase text-[#B7AEDB]">Max Risk Amount</div>
            <div className="font-mono-tabular text-base font-bold text-red-400 mt-0.5">
              ${riskAmountUsd.toFixed(2)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-black/35 border border-white/5">
            <div className="text-[10px] uppercase text-[#B7AEDB]">Risk-to-Reward (RRR)</div>
            <div className="font-mono-tabular text-base font-bold text-emerald-300 mt-0.5">
              1 : {rrr}
            </div>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-black/35 border border-white/5 flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase text-[#B7AEDB]">Recommended Position Size</div>
            <div className="text-[11px] text-purple-200">Optimal stake allocation</div>
          </div>
          <div className="font-mono-tabular text-lg font-extrabold text-white">
            {suggestedLots} Lots
          </div>
        </div>
      </div>
    </div>
  );
};
