import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  ArrowLeft,
  Globe,
  RefreshCw,
  AlertCircle,
  Flame,
  Clock,
  Sparkles,
  Activity,
} from 'lucide-react';
import { EconomicCalendarEvent, UserProfile } from '../types';
import { usePlatform } from '../context/PlatformContext';
import { useTheme } from '../context/ThemeContext';

interface EconomicCalendarPageProps {
  user: UserProfile;
  onBack: () => void;
}

export const EconomicCalendarPage: React.FC<EconomicCalendarPageProps> = ({ onBack }) => {
  const { isGoldvest } = usePlatform();
  const { theme } = useTheme();
  const isLightSurface = isGoldvest ? theme !== 'dark' : theme === 'light';

  const [filter, setFilter] = useState<'today' | 'tomorrow' | 'week' | 'high'>('today');
  const [currencyFilter, setCurrencyFilter] = useState<string>('ALL');
  const [events, setEvents] = useState<EconomicCalendarEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [available, setAvailable] = useState<boolean>(true);
  const [sourceName, setSourceName] = useState<string>('Financial Modeling Feed');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const fetchCalendar = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setErrorMessage('');
    try {
      const res = await fetch('/api/economic-calendar', { cache: 'no-store' });
      const data = await res.json();
      if (data.ok) {
        setAvailable(Boolean(data.available));
        setSourceName(data.source || 'Economic Calendar Feed');
        setEvents(Array.isArray(data.events) ? data.events : []);
        if (!data.available && data.message) {
          setErrorMessage(data.message);
        }
      } else {
        setAvailable(false);
        setErrorMessage(data.error || 'Failed to fetch economic calendar feed.');
      }
    } catch (err) {
      setAvailable(false);
      setErrorMessage(err instanceof Error ? err.message : 'Network error loading calendar.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCalendar();
  }, []);

  const filteredEvents = events.filter((ev) => {
    const evDate = new Date(ev.dateIso).toISOString().slice(0, 10);
    const todayStr = new Date().toISOString().slice(0, 10);
    const tomorrowStr = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

    let passesDate = true;
    if (filter === 'today') passesDate = evDate === todayStr;
    else if (filter === 'tomorrow') passesDate = evDate === tomorrowStr;
    else if (filter === 'high') passesDate = ev.impact === 'High';

    let passesCurrency = true;
    if (currencyFilter !== 'ALL') {
      passesCurrency = (ev.currency || '').toUpperCase() === currencyFilter;
    }

    return passesDate && passesCurrency;
  });

  const currencies = ['ALL', 'USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD'];

  const activeSegmentClass = isGoldvest
    ? 'bg-gradient-to-r from-[#8B5E14] via-[#A6741D] to-[#744C0D] text-[#FFFBEB] shadow-[0_6px_16px_rgba(120,53,15,0.34),inset_0_1px_0_rgba(255,248,220,0.45)] border border-[#F5D78E]/50'
    : 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white shadow-[0_6px_16px_rgba(124,58,237,0.42),inset_0_1px_0_rgba(255,255,255,0.35)] border border-white/30';

  const headerEmblemClass = isGoldvest
    ? 'bg-gradient-to-br from-[#9C6C1B] via-[#C6932E] to-[#6B460B] text-[#FFFBEB] border border-[#F5DC93]/60 shadow-[0_8px_18px_rgba(120,53,15,0.32)]'
    : 'bg-gradient-to-br from-amber-500 to-rose-500 text-white border border-white/35 shadow-[0_8px_18px_rgba(245,158,11,0.4)]';

  const dividerClass = isGoldvest
    ? isLightSurface
      ? 'border-[#B45309]/15'
      : 'border-[#FDE68A]/20'
    : isLightSurface
      ? 'border-slate-200/80'
      : 'border-purple-200/15';

  const timelineSpineClass = isGoldvest
    ? isLightSurface
      ? 'bg-[#B45309]/25'
      : 'bg-[#FDE68A]/30'
    : isLightSurface
      ? 'bg-purple-400/35'
      : 'bg-purple-300/25';

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-2 pb-28 md:pb-12 space-y-5 animate-page-enter">
      {/* Page Header */}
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
              <CalendarDays className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#F8F7FC] tracking-tight truncate">
                Economic Calendar
              </h1>
              <div className="text-xs text-[#B7AEDB] font-medium truncate">
                Macro releases · {filteredEvents.length} scheduled
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchCalendar(true)}
          disabled={refreshing}
          className="morph-btn morph-secondary px-3.5 h-10 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="surface-card rounded-3xl p-3 sm:p-4 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(
            [
              { key: 'today', label: 'Today', icon: Clock },
              { key: 'tomorrow', label: 'Tomorrow', icon: CalendarDays },
              { key: 'week', label: 'This Week', icon: Sparkles },
              { key: 'high', label: 'High Impact', icon: Flame },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isActive = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={`min-h-[40px] py-2 px-3 rounded-2xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? activeSegmentClass
                    : 'surface-inset text-[#B7AEDB] hover:text-[#F8F7FC]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2.5 border-t ${dividerClass}`}>
          {currencies.map((cur) => (
            <button
              key={cur}
              type="button"
              onClick={() => setCurrencyFilter(cur)}
              className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-mono-tabular font-bold shrink-0 transition-all cursor-pointer ${
                currencyFilter === cur
                  ? activeSegmentClass
                  : 'surface-inset text-[#B7AEDB] hover:text-[#F8F7FC]'
              }`}
            >
              {cur}
            </button>
          ))}
        </div>
      </div>

      {/* Vertical Chronological Timeline */}
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="surface-card rounded-3xl p-5 animate-pulse flex flex-col gap-3"
            >
              <div className="h-3.5 w-32 rounded-full surface-inset" />
              <div className="h-5 w-3/4 rounded-full surface-inset" />
              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="h-8 rounded-xl surface-inset" />
                <div className="h-8 rounded-xl surface-inset" />
                <div className="h-8 rounded-xl surface-inset" />
              </div>
            </div>
          ))}
        </div>
      ) : !available || filteredEvents.length === 0 ? (
        <div className="surface-card-highlight rounded-3xl p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl surface-inset flex items-center justify-center mx-auto text-amber-400">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#F8F7FC]">
              No Events Scheduled
            </h2>
            <p className="text-xs text-[#B7AEDB] max-w-md mx-auto">
              {errorMessage || 'Adjust date or currency filters to view upcoming releases.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setFilter('today');
              setCurrencyFilter('ALL');
              fetchCalendar(true);
            }}
            className="morph-btn morph-primary px-5 h-11 rounded-2xl font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Reset Filters</span>
          </button>
        </div>
      ) : (
        <div className="relative pl-5 sm:pl-6 space-y-4">
          {/* Structural Vertical Timeline Spine */}
          <div
            aria-hidden="true"
            className={`absolute left-[9px] sm:left-[11px] top-3 bottom-3 w-[2px] rounded-full ${timelineSpineClass}`}
          />

          {filteredEvents.map((ev) => {
            const timeStr = new Date(ev.dateIso).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              timeZone: 'UTC',
            });

            const isHigh = ev.impact === 'High';
            const isMedium = ev.impact === 'Medium';

            return (
              <div key={ev.id} className="relative">
                {/* Timeline Node Dot */}
                <span
                  aria-hidden="true"
                  className={`absolute -left-5 sm:-left-6 top-5 w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    isHigh
                      ? 'bg-rose-500 border-rose-200 shadow-[0_0_10px_rgba(244,63,94,0.55)]'
                      : isMedium
                        ? 'bg-amber-500 border-amber-200 shadow-[0_0_8px_rgba(245,158,11,0.45)]'
                        : isGoldvest
                          ? 'bg-[#B45309] border-[#FDE68A]'
                          : 'bg-[#9333EA] border-purple-200'
                  }`}
                />

                <div className="surface-card rounded-3xl p-4 sm:p-5 space-y-3 hover:-translate-y-0.5 transition-transform duration-200">
                  {/* Quiet Typographic Metadata Header */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-mono-tabular">
                      <span className="font-extrabold text-[#F8F7FC]">{timeStr} UTC</span>
                      <span aria-hidden="true" className="text-[#B7AEDB]">·</span>
                      <span className="font-extrabold text-[#C084FC]">
                        {ev.currency || 'USD'}
                      </span>
                    </div>

                    <div
                      className={`inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold ${
                        isHigh
                          ? 'text-rose-400'
                          : isMedium
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                      }`}
                    >
                      {isHigh ? (
                        <Flame className="w-3.5 h-3.5" />
                      ) : (
                        <Activity className="w-3.5 h-3.5" />
                      )}
                      <span>{ev.impact}</span>
                    </div>
                  </div>

                  {/* Event Headline */}
                  <h2 className="font-display text-sm sm:text-base font-extrabold text-[#F8F7FC] leading-snug">
                    {ev.title}
                  </h2>

                  {/* Hairline 3-Column Macro Figures */}
                  <div
                    className={`grid grid-cols-3 pt-3 border-t text-xs font-mono-tabular divide-x ${dividerClass} ${
                      isGoldvest ? 'divide-[#B45309]/15' : 'divide-purple-200/15'
                    }`}
                  >
                    <div className="pr-2">
                      <div className="text-[10px] text-[#B7AEDB] font-semibold">Previous</div>
                      <div className="font-bold text-[#F8F7FC] mt-0.5">{ev.previous || '—'}</div>
                    </div>
                    <div className="px-3 text-center">
                      <div className="text-[10px] text-[#B7AEDB] font-semibold">Forecast</div>
                      <div className="font-bold text-[#C084FC] mt-0.5">{ev.forecast || '—'}</div>
                    </div>
                    <div className="pl-2 text-right">
                      <div className="text-[10px] text-[#B7AEDB] font-semibold">Actual</div>
                      <div className="font-extrabold text-emerald-400 mt-0.5">
                        {ev.actual || 'Pending'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Clean Source Footer */}
      <div className="surface-inset rounded-2xl px-4 py-3 flex items-center justify-between gap-2 text-xs text-[#B7AEDB]">
        <span className="flex items-center gap-2 truncate">
          <Globe className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{sourceName}</span>
        </span>
        <button
          type="button"
          onClick={() => fetchCalendar(true)}
          className="font-bold text-[#F8F7FC] hover:underline inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Sync</span>
        </button>
      </div>
    </div>
  );
};
