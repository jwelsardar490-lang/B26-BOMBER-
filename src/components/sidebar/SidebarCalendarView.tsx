import React, { useEffect, useState } from 'react';
import { CalendarDays, Globe, RefreshCw, AlertCircle } from 'lucide-react';
import { EconomicCalendarEvent } from '../../types';

export const SidebarCalendarView: React.FC = () => {
  const [filter, setFilter] = useState<'today' | 'tomorrow' | 'week' | 'high'>('today');
  const [events, setEvents] = useState<EconomicCalendarEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [available, setAvailable] = useState<boolean>(true);
  const [sourceName, setSourceName] = useState<string>('Financial Feed API');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const fetchCalendar = async () => {
    setLoading(true);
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
    }
  };

  useEffect(() => {
    fetchCalendar();
  }, []);

  const filteredEvents = events.filter((ev) => {
    const evDate = new Date(ev.dateIso).toISOString().slice(0, 10);
    const todayStr = new Date().toISOString().slice(0, 10);
    const tomorrowStr = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

    if (filter === 'today') return evDate === todayStr;
    if (filter === 'tomorrow') return evDate === tomorrowStr;
    if (filter === 'high') return ev.impact === 'High';
    return true; // 'week'
  });

  return (
    <div className="space-y-4 animate-page-enter">
      {/* Filter Tabs */}
      <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#130C29] border border-purple-300/15">
        {(['today', 'tomorrow', 'week', 'high'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
              filter === f
                ? 'bg-gradient-to-r from-amber-600 to-yellow-600 text-white shadow'
                : 'text-[#B7AEDB] hover:text-white'
            }`}
          >
            {f === 'high' ? 'High Impact' : f}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="p-8 rounded-2xl surface-inset text-center text-xs text-[#B7AEDB] space-y-2">
          <div className="w-6 h-6 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <span>Fetching live macroeconomic data...</span>
        </div>
      ) : !available || filteredEvents.length === 0 ? (
        <div className="p-6 rounded-2xl surface-inset text-center space-y-3 border border-amber-500/30">
          <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
          <div className="font-display text-sm font-bold text-white">Calendar Data Unavailable</div>
          <p className="text-xs text-[#B7AEDB] leading-relaxed">
            {errorMessage || 'No live events currently match the selected filter or the upstream feed is rate-limited.'}
          </p>
          <button
            type="button"
            onClick={fetchCalendar}
            className="px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer hover:bg-amber-500/30 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry Feed
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredEvents.map((ev) => {
            const timeStr = new Date(ev.dateIso).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              timeZone: 'UTC',
            });
            return (
              <div key={ev.id} className="p-3.5 rounded-2xl surface-inset space-y-2 border border-purple-300/15">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular font-bold text-amber-300">{timeStr} UTC</span>
                    <span className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-400/30 text-[10px] font-bold text-white">
                      {ev.currency || 'USD'}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${
                      ev.impact === 'High'
                        ? 'bg-red-500/20 border border-red-400/40 text-red-300'
                        : 'bg-amber-500/20 border border-amber-400/40 text-amber-300'
                    }`}
                  >
                    {ev.impact} Impact
                  </span>
                </div>

                <div className="font-display text-xs font-bold text-white">{ev.title}</div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-mono-tabular border-t border-purple-200/10 pt-2 text-[#B7AEDB]">
                  <div>
                    Prev: <span className="text-white">{ev.previous || '-'}</span>
                  </div>
                  <div>
                    Fcst: <span className="text-white">{ev.forecast || '-'}</span>
                  </div>
                  <div className="text-right">
                    Actual: <span className="text-emerald-300 font-bold">{ev.actual || '-'}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between text-[10px] text-[#B7AEDB] px-1 pt-1">
        <span className="flex items-center gap-1 truncate">
          <Globe className="w-3 h-3 text-amber-300 shrink-0" /> Source: {sourceName}
        </span>
        <button
          type="button"
          onClick={fetchCalendar}
          className="text-pink-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className="w-2.5 h-2.5" /> Refresh
        </button>
      </div>
    </div>
  );
};
