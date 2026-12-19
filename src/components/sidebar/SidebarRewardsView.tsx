import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { Trophy, Sparkles, Lock, ShieldCheck } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { AchievementId, SignalHistoryRecord, UserProfile } from '../../types';
import { mapCollectionStateDoc } from '../../services/dbService';
import { evaluateUserAchievements } from '../../services/collectionService';
import { LuxuryBadge3D } from '../LuxuryBadges3D';
import { BadgePopoutShowcase, ActivePopoutBadge } from '../BadgePopoutShowcase';

interface SidebarRewardsViewProps {
  user: UserProfile;
}

export const SidebarRewardsView: React.FC<SidebarRewardsViewProps> = ({ user }) => {
  const [collectionState, setCollectionState] = useState<any>(null);
  const [historyRecords, setHistoryRecords] = useState<SignalHistoryRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'unlocked' | 'locked' | 'premium'>('all');
  const [activePopout, setActivePopout] = useState<ActivePopoutBadge | null>(null);

  useEffect(() => {
    if (!user.id) return;
    const ref = doc(db, 'users', user.id, 'collection_state', 'profile');
    const unsub = onSnapshot(ref, (snap) => {
      if (!snap.exists()) {
        setCollectionState(null);
        return;
      }
      setCollectionState(mapCollectionStateDoc(snap.data() as Record<string, unknown>, user.id));
    });
    return () => unsub();
  }, [user.id]);

  useEffect(() => {
    let active = true;
    if (!user.id) return;
    const loadHist = async () => {
      try {
        const q = query(collection(db, 'users', user.id, 'signal_history'), orderBy('created_at', 'desc'), limit(200));
        const snap = await getDocs(q);
        if (!active) return;
        setHistoryRecords(
          snap.docs.map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              id: String(data.id || d.id),
              user_id: String(data.user_id || user.id),
              pair: String(data.pair || ''),
              pair_display: String(data.pair_display || ''),
              market: data.market === 'OTC' ? 'OTC' : data.market === 'REAL' ? 'REAL' : 'LIVE',
              direction: data.direction === 'PUT' ? 'PUT' : 'CALL',
              timeframe: String(data.timeframe || 'M1'),
              source: data.source === 'FUTURE' ? 'FUTURE' : 'LIVE',
              result: data.result === 'WIN' ? 'WIN' : data.result === 'LOSS' ? 'LOSS' : data.result === 'MTG' ? 'MTG' : 'PENDING',
              entry_time: String(data.entry_time || ''),
              entry_display: String(data.entry_display || ''),
              usage_date: String(data.usage_date || ''),
              created_at: '',
            };
          })
        );
      } catch (err) {
        console.warn('Rewards history load notice:', err);
      }
    };
    loadHist();
    return () => {
      active = false;
    };
  }, [user.id]);

  const evaluation = evaluateUserAchievements({
    user,
    history: historyRecords,
    persistedUnlockedIds: collectionState?.unlocked_achievement_ids ?? [],
    persistedUnlockDates: collectionState?.achievement_unlock_dates ?? {},
  });

  const allBadges = [...evaluation.freeAchievements, ...evaluation.premiumAchievements];
  const filteredBadges = allBadges.filter((b) => {
    if (activeTab === 'unlocked') return b.unlocked;
    if (activeTab === 'locked') return !b.unlocked;
    if (activeTab === 'premium') return b.category === 'PREMIUM';
    return true;
  });

  const handleBadgeActivate = (id: AchievementId, sourceEl: HTMLButtonElement) => {
    const rect = sourceEl.getBoundingClientRect();
    setActivePopout({
      id,
      sourceRect: rect,
      getSourceRect: () => rect,
    });
  };

  return (
    <div className="space-y-4 animate-page-enter">
      <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-950/50 to-purple-950/50 border border-emerald-400/30 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
              <Trophy className="w-4.5 h-4.5" />
            </div>
            <div>
              <div className="font-display text-sm font-bold text-white">3D Rewards Collection</div>
              <div className="text-[11px] text-[#B7AEDB]">
                {evaluation.freeAchievements.filter((a) => a.unlocked).length + evaluation.premiumAchievements.filter((a) => a.unlocked).length} of {allBadges.length} Trophies Unlocked
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#130C29] border border-purple-300/15">
        {(['all', 'unlocked', 'locked', 'premium'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
              activeTab === tab
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow'
                : 'text-[#B7AEDB] hover:text-white'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Grid of 3D Badges */}
      <div className="surface-inset rounded-2xl p-3.5">
        <div className="grid grid-cols-3 gap-3">
          {filteredBadges.map((badge) => (
            <div key={badge.id} className="flex flex-col items-center gap-1.5">
              <div className="w-20 h-20">
                <LuxuryBadge3D
                  id={badge.id}
                  unlocked={badge.unlocked}
                  onActivate={handleBadgeActivate}
                />
              </div>
              <div className="text-center truncate w-full">
                <div className="font-display text-[11px] font-bold text-white truncate">{badge.title}</div>
                <div className="text-[9px] text-[#B7AEDB]">{badge.unlocked ? 'Unlocked' : `${badge.current}/${badge.target}`}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <BadgePopoutShowcase active={activePopout} onComplete={() => setActivePopout(null)} />
    </div>
  );
};
