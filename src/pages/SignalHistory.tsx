import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  Download,
  History,
  Loader2,
  RefreshCw,
  RotateCw,
  Search,
  Square,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { SignalHistoryRecord, SignalResultStatus, UserProfile } from '../types';
import { dbService } from '../services/dbService';
import { quantexService } from '../services/quantexService';
import { getDhakaDate } from '../firebase';
import { PairFlags } from '../components/CurrencyFlags';
import { usePageLoadingEffect } from '../context/LoadingContext';

interface SignalHistoryProps {
  user: UserProfile;
  onBack: () => void;
}

type ResultFilter = 'ALL' | 'WIN' | 'LOSS' | 'MTG' | 'PENDING';
type DateScope = 'ALL' | 'TODAY' | 'PREVIOUS';

type ConfirmModalState =
  | { type: 'single'; record: SignalHistoryRecord }
  | { type: 'bulk'; ids: string[] }
  | { type: 'clear_all'; totalCount: number }
  | null;

const SEGMENT_SLOTS = 15;

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const SignalHistory: React.FC<SignalHistoryProps> = ({ user, onBack }) => {
  const [records, setRecords] = useState<SignalHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [resultFilter, setResultFilter] = useState<ResultFilter>('ALL');
  const [dateScope, setDateScope] = useState<DateScope>('ALL');
  const [selectedDate, setSelectedDate] = useState<string>('');

  // Selection & Deletion
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const todayDhaka = useMemo(() => getDhakaDate(), []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await dbService.getUserSignalHistory(user.id, 100, null);
      setRecords(res.records);
      setLastDoc(res.lastDoc);
      setHasMore(res.hasMore);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load Signal History from Firestore.'
      );
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  usePageLoadingEffect('history', loading, 'Loading Market Charts...');

  // Sync any pending QUANTEX API live signals that may have settled after closing the modal
  useEffect(() => {
    if (!records.length) return;
    const pendingQuantex = records
      .filter(
        (r) =>
          r.result === 'PENDING' &&
          r.source === 'LIVE' &&
          r.external_signal_id &&
          !r.external_signal_id.startsWith('otc_') &&
          !r.external_signal_id.startsWith('qx_md_')
      )
      .slice(0, 5);

    if (pendingQuantex.length === 0) return;

    let cancelled = false;
    (async () => {
      for (const rec of pendingQuantex) {
        if (cancelled || !rec.external_signal_id) break;
        try {
          const remote = await quantexService.getSignalById(rec.external_signal_id);
          if (cancelled || remote.status !== 'settled' || !remote.result) continue;
          if (remote.result !== 'WIN' && remote.result !== 'LOSS') continue;
          const nextRes: 'WIN' | 'LOSS' | 'MTG' =
            remote.result === 'WIN' && remote.mtg_level && remote.mtg_level > 0
              ? 'MTG'
              : remote.result;
          await dbService.updateSignalHistoryResult(user.id, rec.id, nextRes);
          if (!cancelled) {
            setRecords((prev) =>
              prev.map((item) =>
                item.id === rec.id
                  ? { ...item, result: nextRes, resolved_at: new Date().toISOString() }
                  : item
              )
            );
          }
        } catch {
          // Non-fatal background sync error
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [records, user.id]);

  const handleLoadMore = async () => {
    if (!hasMore || !lastDoc || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await dbService.getUserSignalHistory(user.id, 100, lastDoc);
      setRecords((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const merged = [...prev];
        for (const item of res.records) {
          if (!seen.has(item.id)) merged.push(item);
        }
        return merged;
      });
      setLastDoc(res.lastDoc);
      setHasMore(res.hasMore);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load older signals.');
    } finally {
      setLoadingMore(false);
    }
  };

  // Real Today's Statistics (Asia/Dhaka) — calculated strictly from saved records
  const todayStats = useMemo(() => {
    const todayRecords = records.filter((r) => r.usage_date === todayDhaka);
    const total = todayRecords.length;
    const win = todayRecords.filter((r) => r.result === 'WIN').length;
    const mtg = todayRecords.filter((r) => r.result === 'MTG').length;
    const loss = todayRecords.filter((r) => r.result === 'LOSS').length;
    const settled = win + mtg + loss;
    const accuracy = settled > 0 ? Math.round(((win + mtg) / settled) * 100) : null;

    //Chronological slice of up to 15 signals for the segmented performance bar
    const chronological = [...todayRecords].reverse().slice(-SEGMENT_SLOTS);
    const segments: Array<SignalResultStatus | 'EMPTY'> = Array.from(
      { length: SEGMENT_SLOTS },
      (_, idx) => (idx < chronological.length ? chronological[idx].result : 'EMPTY')
    );

    return { total, win, mtg, loss, settled, accuracy, segments };
  }, [records, todayDhaka]);

  // Overall Total Statistics across all history records
  const overallStats = useMemo(() => {
    const total = records.length;
    const win = records.filter((r) => r.result === 'WIN').length;
    const mtg = records.filter((r) => r.result === 'MTG').length;
    const loss = records.filter((r) => r.result === 'LOSS').length;
    const settled = win + mtg + loss;
    const accuracy = settled > 0 ? Math.round(((win + mtg) / settled) * 100) : (total > 0 ? 100 : 0);
    return { total, win, mtg, loss, settled, accuracy };
  }, [records]);

  const displayAccuracy = todayStats.accuracy !== null ? todayStats.accuracy : overallStats.accuracy;

  // Filtered list (newest first)
  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...records]
      .filter((r) => {
        if (resultFilter !== 'ALL' && r.result !== resultFilter) return false;
        if (selectedDate) {
          if (r.usage_date !== selectedDate) return false;
        } else if (dateScope === 'TODAY') {
          if (r.usage_date !== todayDhaka) return false;
        } else if (dateScope === 'PREVIOUS') {
          if (r.usage_date === todayDhaka) return false;
        }
        if (q) {
          const matchesPair =
            r.pair_display.toLowerCase().includes(q) ||
            r.pair.toLowerCase().includes(q) ||
            r.market.toLowerCase().includes(q) ||
            r.direction.toLowerCase().includes(q) ||
            r.timeframe.toLowerCase().includes(q) ||
            r.source.toLowerCase().includes(q);
          if (!matchesPair) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [records, searchQuery, resultFilter, dateScope, selectedDate, todayDhaka]);

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allFilteredSelected =
    filteredRecords.length > 0 && filteredRecords.every((r) => selectedIds.has(r.id));

  const handleToggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredRecords.map((r) => r.id)));
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmModal || isDeleting) return;
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      if (confirmModal.type === 'single') {
        const targetId = confirmModal.record.id;
        await dbService.deleteSignalHistoryRecord(user.id, targetId);
        setRecords((prev) => prev.filter((r) => r.id !== targetId));
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(targetId);
          return next;
        });
        showToast('Signal record deleted.');
      } else if (confirmModal.type === 'bulk') {
        const idsToDelete = confirmModal.ids;
        await dbService.deleteSignalHistoryBatch(user.id, idsToDelete);
        const delSet = new Set(idsToDelete);
        setRecords((prev) => prev.filter((r) => !delSet.has(r.id)));
        setSelectedIds(new Set());
        setSelectionMode(false);
        showToast(`Deleted ${idsToDelete.length} signal records.`);
      } else if (confirmModal.type === 'clear_all') {
        const count = await dbService.clearUserSignalHistory(user.id);
        setRecords([]);
        setSelectedIds(new Set());
        setSelectionMode(false);
        setHasMore(false);
        setLastDoc(null);
        showToast(
          count > 0 ? `Cleared ${count} signal records.` : 'Signal history is already empty.'
        );
      }
      setConfirmModal(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete signal records.');
      setConfirmModal(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleVerifyResult = async (record: SignalHistoryRecord, outcome: 'WIN' | 'MTG' | 'LOSS') => {
    if (updatingId || record.result !== 'PENDING') return;
    setUpdatingId(record.id);
    try {
      await dbService.updateSignalHistoryResult(user.id, record.id, outcome);
      setRecords((prev) =>
        prev.map((r) =>
          r.id === record.id
            ? { ...r, result: outcome, resolved_at: new Date().toISOString() }
            : r
        )
      );
      showToast(`${record.pair_display} marked as ${outcome}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update signal outcome.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleExportCsv = () => {
    if (filteredRecords.length === 0) {
      showToast('No signal records to export for the current filter.');
      return;
    }

    const headers = [
      'Date (UTC+6)',
      'Time (UTC+6)',
      'Market Pair',
      'Market Type',
      'Direction',
      'Timeframe',
      'Source',
      'Expiry',
      'Result',
    ];
    const rows = filteredRecords.map((r) => [
      r.usage_date,
      r.entry_display,
      r.pair_display,
      r.market,
      r.direction,
      r.timeframe,
      r.source,
      r.expiry_time || '',
      r.result,
    ]);

    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `b26-bomber-signal-history-${todayDhaka}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredRecords.length} signals to CSV.`);
  };

  const renderResultBadge = (result: SignalResultStatus) => {
    switch (result) {
      case 'WIN':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-400/40 text-[11px] font-bold text-[#4ADE80] shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Win
          </span>
        );
      case 'MTG':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-500/16 border border-purple-400/45 text-[11px] font-bold text-[#C084FC] shrink-0">
            <RotateCw className="w-3.5 h-3.5" />
            MTG
          </span>
        );
      case 'LOSS':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/14 border border-rose-400/45 text-[11px] font-bold text-[#FB7185] shrink-0">
            <XCircle className="w-3.5 h-3.5" />
            Loss
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/10 border border-amber-300/35 text-[11px] font-bold text-amber-300 shrink-0">
            <Clock className="w-3.5 h-3.5" />
            Pending
          </span>
        );
    }
  };

  return (
    <div className="max-w-lg md:max-w-3xl mx-auto px-4 pt-4 pb-28 md:pb-16 space-y-4 animate-page-enter">
      {/* Header Row — Glowing Robot Ring + Signal History + CSV Download Button */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Dashboard"
            className="morph-btn morph-secondary w-11 h-11 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#E9D5FF]" />
          </button>

          <div
            className="w-11 h-11 rounded-full p-[2px] shrink-0 shadow-[0_0_20px_rgba(168,85,247,0.45)]"
            style={{
              background: 'linear-gradient(135deg, #38BDF8 0%, #A855F7 55%, #EC4899 100%)',
            }}
          >
            <div className="w-full h-full rounded-full bg-[#120B29] flex items-center justify-center">
              <Bot className="w-5 h-5 text-white" />
            </div>
          </div>

          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#F8F7FC] text-3d truncate leading-tight">
              Signal History
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadHistory}
            disabled={loading}
            aria-label="Refresh Signal History"
            title="Refresh"
            className="morph-btn morph-secondary w-11 h-11 rounded-2xl flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-[#E9D5FF] ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            aria-label="Download Signal History CSV"
            title="Download CSV"
            className="morph-btn morph-secondary w-11 h-11 rounded-2xl flex items-center justify-center cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#E9D5FF]" />
          </button>
        </div>
      </div>

      {/* Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          className="surface-card rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-emerald-300 border border-emerald-400/35"
        >
          <span className="inline-flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            {toastMsg}
          </span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label="Dismiss notification"
            className="text-[#B7AEDB] hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Error Banner */}
      {errorMsg && (
        <div className="rounded-2xl bg-red-500/12 border border-red-400/35 px-4 py-3 text-xs text-red-200 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-300 hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Today's Performance Statistics Card (Matches Reference UI) */}
      <section className="surface-card-highlight rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-[#9D93C8]">
              {todayStats.accuracy !== null ? "Today's Accuracy" : "Total Accuracy"}
            </div>
            <div className="font-mono-tabular text-[40px] sm:text-[46px] font-black leading-none tracking-tight text-[#84CC16] mt-1">
              {displayAccuracy !== null ? `${displayAccuracy}%` : '0%'}
            </div>
            <div className="text-[11px] text-[#9D93C8] mt-1 flex items-center gap-2">
              <span>Overall: {overallStats.accuracy}% ({overallStats.settled} settled)</span>
              {todayStats.settled === 0 && todayStats.total > 0 && (
                <span>• Awaiting settlement</span>
              )}
            </div>
          </div>

          <div className="text-right font-mono-tabular">
            <div className="text-sm sm:text-base font-bold text-[#F8F7FC]">
              {overallStats.total} total {overallStats.total === 1 ? 'signal' : 'signals'}
            </div>
            <div className="text-xs text-[#9D93C8] mt-0.5">{todayStats.total} today</div>
          </div>
        </div>

        {/* Segmented Horizontal Pill Performance Bar */}
        <div
          className="flex items-center gap-1 sm:gap-1.5 pt-0.5"
          aria-label="Today's signal performance segments"
        >
          {todayStats.segments.map((seg, idx) => {
            let colorClass = 'bg-[#2C244E]';
            if (seg === 'WIN') {
              colorClass = 'bg-[#65E817] shadow-[0_0_8px_rgba(101,232,23,0.45)]';
            } else if (seg === 'MTG') {
              colorClass = 'bg-[#9333EA] shadow-[0_0_8px_rgba(147,51,234,0.48)]';
            } else if (seg === 'LOSS') {
              colorClass = 'bg-[#F43F5E] shadow-[0_0_8px_rgba(244,63,94,0.48)]';
            } else if (seg === 'PENDING') {
              colorClass = 'bg-[#47416A]';
            }
            return (
              <span
                key={idx}
                className={`flex-1 h-2 rounded-full transition-colors ${colorClass}`}
              />
            );
          })}
        </div>

        {/* Win / MTG / Loss Bottom 3-Column Metrics */}
        <div className="grid grid-cols-3 divide-x divide-white/10 pt-1 text-center">
          <div className="px-2">
            <div className="font-mono-tabular text-2xl sm:text-[26px] font-extrabold text-[#4ADE80] leading-tight">
              {todayStats.win}
            </div>
            <div className="text-xs text-[#9D93C8] mt-0.5">Win</div>
          </div>

          <div className="px-2">
            <div className="font-mono-tabular text-2xl sm:text-[26px] font-extrabold text-[#A855F7] leading-tight">
              {todayStats.mtg}
            </div>
            <div className="text-xs text-[#9D93C8] mt-0.5">MTG</div>
          </div>

          <div className="px-2">
            <div className="font-mono-tabular text-2xl sm:text-[26px] font-extrabold text-[#F43F5E] leading-tight">
              {todayStats.loss}
            </div>
            <div className="text-xs text-[#9D93C8] mt-0.5">Loss</div>
          </div>
        </div>
      </section>

      {/* Search, Filters & Delete Management Bar */}
      <section className="surface-card rounded-2xl p-3.5 space-y-3">
        {/* Search Input + Exact Date Picker */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#9B8FC7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pair or market (e.g. USD/ARS, OTC)..."
              aria-label="Search signal history"
              className="w-full surface-inset rounded-xl pl-10 pr-8 py-2.5 text-xs sm:text-sm text-[#F8F7FC] placeholder-[#9B8FC7] focus:outline-none focus:border-[#C084FC]/60"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9B8FC7] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="relative flex items-center gap-1.5">
            <div className="relative flex-1 sm:w-40">
              <Calendar className="w-3.5 h-3.5 text-[#9B8FC7] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Filter by date"
                className="w-full surface-inset rounded-xl pl-8 pr-2.5 py-2.5 text-xs font-mono-tabular text-[#F8F7FC] focus:outline-none focus:border-[#C084FC]/60"
              />
            </div>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate('')}
                aria-label="Clear date filter"
                className="morph-btn morph-secondary px-2.5 py-2 rounded-xl text-[11px] font-semibold text-[#E9D5FF] cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Result & Date Scope Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'WIN', 'LOSS', 'MTG', 'PENDING'] as ResultFilter[]).map((rf) => (
            <button
              key={rf}
              type="button"
              onClick={() => setResultFilter(rf)}
              className={`morph-btn px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                resultFilter === rf ? 'morph-explore' : 'morph-secondary opacity-80'
              }`}
            >
              <span className="morph-btn-label">{rf === 'ALL' ? 'All' : rf}</span>
            </button>
          ))}

          <span className="w-px h-4 bg-white/10 mx-0.5 hidden sm:inline-block" aria-hidden="true" />

          <button
            type="button"
            onClick={() => {
              setSelectedDate('');
              setDateScope('TODAY');
            }}
            className={`morph-btn px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap ${
              !selectedDate && dateScope === 'TODAY'
                ? 'morph-primary'
                : 'morph-secondary opacity-80'
            }`}
          >
            <span className="morph-btn-label">Today</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedDate('');
              setDateScope('PREVIOUS');
            }}
            className={`morph-btn px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap ${
              !selectedDate && dateScope === 'PREVIOUS'
                ? 'morph-primary'
                : 'morph-secondary opacity-80'
            }`}
          >
            <span className="morph-btn-label">Previous Days</span>
          </button>

          {dateScope !== 'ALL' && !selectedDate && (
            <button
              type="button"
              onClick={() => setDateScope('ALL')}
              className="text-[11px] text-[#C084FC] hover:text-white px-2 py-1 font-semibold cursor-pointer"
            >
              All Days
            </button>
          )}
        </div>

        {/* Delete Management Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
          <div className="text-[11px] text-[#B7AEDB] font-mono-tabular">
            Showing {filteredRecords.length} of {records.length} signal{records.length === 1 ? '' : 's'}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {records.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSelectionMode((prev) => !prev);
                    setSelectedIds(new Set());
                  }}
                  className={`morph-btn px-3 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    selectionMode ? 'morph-primary' : 'morph-secondary'
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>{selectionMode ? 'Done' : 'Select'}</span>
                </button>

                {selectionMode && filteredRecords.length > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleSelectAll}
                    className="morph-btn morph-secondary px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer"
                  >
                    {allFilteredSelected ? 'Deselect All' : 'Select All'}
                  </button>
                )}

                {selectionMode && selectedIds.size > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmModal({ type: 'bulk', ids: Array.from(selectedIds) })
                    }
                    className="morph-btn morph-danger px-3 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete ({selectedIds.size})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setConfirmModal({ type: 'clear_all', totalCount: records.length })
                  }
                  className="morph-btn morph-danger px-3 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All</span>
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Vertical Signal History Timeline */}
      {loading ? (
        <div className="surface-card rounded-3xl py-14 flex flex-col items-center justify-center gap-3 text-center">
          <Loader2 className="w-7 h-7 text-[#C084FC] animate-spin" />
          <div className="text-xs text-[#B7AEDB]">Loading your Signal History...</div>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="surface-card rounded-3xl py-12 px-6 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-[#241848] border border-purple-200/20 flex items-center justify-center text-[#C084FC] mx-auto">
            <History className="w-6 h-6" />
          </div>
          <h2 className="font-display text-base font-bold text-[#F8F7FC]">
            {records.length === 0 ? 'No Signals Recorded Yet' : 'No Matching Signals'}
          </h2>
          <p className="text-xs text-[#B7AEDB] max-w-xs mx-auto leading-relaxed">
            {records.length === 0
              ? 'Generate a Live or Future Signal and it will automatically appear in your verified history timeline.'
              : 'Try adjusting your result filter, date selection, or currency pair search query.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          {filteredRecords.map((item, idx) => {
            const isLast = idx === filteredRecords.length - 1;
            const isCall = item.direction === 'CALL';
            const isSelected = selectedIds.has(item.id);

            let dotClass = 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.65)]';
            if (item.result === 'WIN') {
              dotClass = 'bg-[#4ADE80] shadow-[0_0_12px_rgba(74,222,128,0.8)]';
            } else if (item.result === 'MTG') {
              dotClass = 'bg-[#A855F7] shadow-[0_0_12px_rgba(168,85,247,0.85)]';
            } else if (item.result === 'LOSS') {
              dotClass = 'bg-[#F43F5E] shadow-[0_0_12px_rgba(244,63,94,0.8)]';
            }

            return (
              <div key={item.id} className="flex items-stretch gap-2.5 sm:gap-3">
                {/* Left Timestamp Column */}
                <div className="w-11 pt-4 text-right font-mono-tabular text-xs font-semibold text-[#9D93C8] shrink-0">
                  <div>{item.entry_display}</div>
                  {item.usage_date !== todayDhaka && (
                    <div className="text-[9px] text-[#7D73A8] mt-0.5">
                      {item.usage_date.slice(5)}
                    </div>
                  )}
                </div>

                {/* Vertical Timeline Dot + Connector Line */}
                <div className="flex flex-col items-center pt-5 shrink-0" aria-hidden="true">
                  <span className={`w-2.5 h-2.5 rounded-full ${dotClass}`} />
                  {!isLast && <span className="w-px flex-1 bg-white/10 mt-2 min-h-[20px]" />}
                </div>

                {/* Signal Timeline Card */}
                <div
                  onClick={selectionMode ? () => handleToggleSelect(item.id) : undefined}
                  className={`flex-1 min-w-0 rounded-2xl p-3 sm:px-4 sm:py-3.5 transition-all bg-gradient-to-r from-[#1A133A]/92 to-[#120D2A]/95 border shadow-[0_8px_22px_rgba(5,2,18,0.55)] ${
                    selectionMode ? 'cursor-pointer' : ''
                  } ${
                    isSelected
                      ? 'border-[#38BDF8]/80 shadow-[0_0_18px_rgba(56,189,248,0.28)]'
                      : 'border-purple-300/18 hover:border-purple-300/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {selectionMode && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleSelect(item.id);
                          }}
                          aria-label={isSelected ? 'Deselect signal' : 'Select signal'}
                          className="text-[#C084FC] shrink-0 cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-[#38BDF8]" />
                          ) : (
                            <Square className="w-4 h-4 text-[#8E82BA]" />
                          )}
                        </button>
                      )}

                      <PairFlags pair={item.pair_display} />

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-display text-sm sm:text-[15px] font-extrabold text-[#F8F7FC] truncate">
                            {item.pair_display}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#2A1F54] border border-purple-200/20 text-[10px] font-bold text-[#C4B5FD]">
                            {item.market}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 mt-1 text-xs">
                          <span
                            className={`inline-flex items-center gap-0.5 font-extrabold tracking-wide ${
                              isCall ? 'text-[#4ADE80]' : 'text-[#FB7185]'
                            }`}
                          >
                            {isCall ? (
                              <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.6]" />
                            ) : (
                              <ArrowDownRight className="w-3.5 h-3.5 stroke-[2.6]" />
                            )}
                            {item.direction}
                          </span>

                          <span className="text-[11px] font-mono-tabular text-[#9D93C8]">
                            · {item.timeframe} · {item.source}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {renderResultBadge(item.result)}

                      {!selectionMode && (
                        <button
                          type="button"
                          onClick={() => setConfirmModal({ type: 'single', record: item })}
                          aria-label={`Delete ${item.pair_display} signal`}
                          title="Delete signal"
                          className="w-8 h-8 rounded-full flex items-center justify-center text-[#9D93C8] hover:text-rose-400 hover:bg-rose-500/12 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Pending Outcome Verification Row (Only shown when status is still PENDING) */}
                  {item.result === 'PENDING' && !selectionMode && (
                    <div className="mt-2.5 pt-2 border-t border-white/8 flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[10px] text-[#9D93C8]">
                        Verify outcome:
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={updatingId === item.id}
                          onClick={() => handleVerifyResult(item, 'WIN')}
                          className="px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-400/35 text-[10px] font-bold text-[#4ADE80] hover:bg-emerald-500/22 cursor-pointer"
                        >
                          Win
                        </button>
                        <button
                          type="button"
                          disabled={updatingId === item.id}
                          onClick={() => handleVerifyResult(item, 'MTG')}
                          className="px-2.5 py-1 rounded-full bg-purple-500/15 border border-purple-400/40 text-[10px] font-bold text-[#C084FC] hover:bg-purple-500/25 cursor-pointer"
                        >
                          MTG
                        </button>
                        <button
                          type="button"
                          disabled={updatingId === item.id}
                          onClick={() => handleVerifyResult(item, 'LOSS')}
                          className="px-2.5 py-1 rounded-full bg-rose-500/12 border border-rose-400/35 text-[10px] font-bold text-[#FB7185] hover:bg-rose-500/22 cursor-pointer"
                        >
                          Loss
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {hasMore && (
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="morph-btn morph-secondary pl-5 pr-2 py-2 rounded-full text-xs font-bold inline-flex items-center gap-2.5 cursor-pointer"
              >
                <span className="morph-btn-label">
                  {loadingMore ? 'Loading...' : 'Load Older Signals'}
                </span>
                <span className="morph-orb w-6 h-6" aria-hidden="true">
                  {loadingMore ? (
                    <Loader2 className="w-3 h-3 text-white animate-spin" />
                  ) : (
                    <ArrowRight className="morph-arrow w-3 h-3 text-white" />
                  )}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Confirmation Dialog for Single / Bulk / Clear All Delete */}
      {confirmModal &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-[#090418]/82 backdrop-blur-md flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Confirm Signal History Deletion"
          >
            <div className="surface-card-highlight rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-2xl animate-page-enter">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-400/40 flex items-center justify-center text-rose-400 shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-extrabold text-[#F8F7FC]">
                    {confirmModal.type === 'clear_all'
                      ? 'Clear All Signal History?'
                      : confirmModal.type === 'bulk'
                        ? `Delete ${confirmModal.ids.length} Signals?`
                        : 'Delete Signal Record?'}
                  </h3>
                  <p className="text-xs text-[#B7AEDB] mt-0.5">
                    {confirmModal.type === 'clear_all'
                      ? `All ${confirmModal.totalCount} records from your account will be permanently removed.`
                      : confirmModal.type === 'bulk'
                        ? `${confirmModal.ids.length} selected records will be permanently removed from your account.`
                        : `${confirmModal.record.pair_display} (${confirmModal.record.entry_display}) will be permanently removed.`}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setConfirmModal(null)}
                  className="morph-btn morph-secondary py-2.5 px-4 rounded-full text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="morph-btn morph-danger py-2.5 px-4 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <span>Confirm Delete</span>
                  )}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
