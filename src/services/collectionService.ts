import {
  AchievementCategory,
  AchievementId,
  CollectibleRarity,
  ExclusiveBadgeId,
  SignalHistoryRecord,
  UserProfile,
} from '../types';

export interface AchievementDefinition {
  id: AchievementId;
  category: AchievementCategory;
  title: string;
  description: string;
  target: number;
  unitLabel: string;
  iconKey:
    | 'zap'
    | 'compass'
    | 'layers'
    | 'target'
    | 'chart'
    | 'shield'
    | 'crown'
    | 'globe'
    | 'calendar'
    | 'flame'
    | 'cpu'
    | 'trophy';
}

export interface EvaluatedAchievement extends AchievementDefinition {
  current: number;
  progressPct: number;
  unlocked: boolean;
  unlockedAt?: string;
  lockedByPlan: boolean;
}

export interface StreakTierDefinition {
  level: number;
  name: string;
  minDays: number;
  badgeColor: string;
  iconKey: 'spark' | 'flame' | 'zap' | 'star' | 'sun' | 'crown';
}

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  // --- Free Plan Achievements (6) ---
  {
    id: 'free_first_signal',
    category: 'FREE',
    title: 'First Contact',
    description: 'Generate your first verified AI signal',
    target: 1,
    unitLabel: 'signal',
    iconKey: 'zap',
  },
  {
    id: 'free_signal_explorer',
    category: 'FREE',
    title: 'Signal Explorer',
    description: 'Generate 5 trading signals in total',
    target: 5,
    unitLabel: 'signals',
    iconKey: 'compass',
  },
  {
    id: 'free_otc_specialist',
    category: 'FREE',
    title: 'OTC Specialist',
    description: 'Analyze 5 OTC market setups',
    target: 5,
    unitLabel: 'OTC signals',
    iconKey: 'layers',
  },
  {
    id: 'free_accuracy_hunter',
    category: 'FREE',
    title: 'Accuracy Hunter',
    description: 'Record 5 winning signal outcomes',
    target: 5,
    unitLabel: 'wins',
    iconKey: 'target',
  },
  {
    id: 'free_market_analyst',
    category: 'FREE',
    title: 'Market Analyst',
    description: 'Complete 15 verified signal analyses',
    target: 15,
    unitLabel: 'signals',
    iconKey: 'chart',
  },
  {
    id: 'free_dedicated_trader',
    category: 'FREE',
    title: 'Dedicated Trader',
    description: 'Reach 25 total generated signals',
    target: 25,
    unitLabel: 'signals',
    iconKey: 'shield',
  },

  // --- Premium Plan Achievements (6) ---
  {
    id: 'prem_lifetime_sovereign',
    category: 'PREMIUM',
    title: 'Lifetime Sovereign',
    description: 'Hold verified Lifetime Premium status',
    target: 1,
    unitLabel: 'plan',
    iconKey: 'crown',
  },
  {
    id: 'prem_multi_market',
    category: 'PREMIUM',
    title: 'Multi-Market Pro',
    description: 'Trade both OTC & Live/Real markets',
    target: 2,
    unitLabel: 'markets',
    iconKey: 'globe',
  },
  {
    id: 'prem_future_architect',
    category: 'PREMIUM',
    title: 'Future Architect',
    description: 'Generate 10 scheduled Future signals',
    target: 10,
    unitLabel: 'future',
    iconKey: 'calendar',
  },
  {
    id: 'prem_precision_streak',
    category: 'PREMIUM',
    title: 'Precision Streak',
    description: 'Achieve 15 verified winning trades',
    target: 15,
    unitLabel: 'wins',
    iconKey: 'flame',
  },
  {
    id: 'prem_elite_strategist',
    category: 'PREMIUM',
    title: 'Elite Strategist',
    description: 'Reach 50 total signals with Premium',
    target: 50,
    unitLabel: 'signals',
    iconKey: 'cpu',
  },
  {
    id: 'prem_apex_legend',
    category: 'PREMIUM',
    title: 'B26 Apex Legend',
    description: 'Reach 100 total signals with Premium',
    target: 100,
    unitLabel: 'signals',
    iconKey: 'trophy',
  },
];

export const STREAK_TIERS: StreakTierDefinition[] = [
  { level: 1, name: 'Starter Spark', minDays: 1, badgeColor: '#38bdf8', iconKey: 'spark' },
  { level: 2, name: 'Rising Flame', minDays: 3, badgeColor: '#fb923c', iconKey: 'flame' },
  { level: 3, name: 'Blaze Runner', minDays: 7, badgeColor: '#22c55e', iconKey: 'zap' },
  { level: 4, name: 'Nova Guardian', minDays: 14, badgeColor: '#a855f7', iconKey: 'star' },
  { level: 5, name: 'Solar Titan', minDays: 30, badgeColor: '#eab308', iconKey: 'sun' },
  { level: 6, name: 'Apex Immortal', minDays: 60, badgeColor: '#f472b6', iconKey: 'crown' },
];

export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];

export function getStreakTier(streakDays: number): StreakTierDefinition {
  let active = STREAK_TIERS[0];
  for (const tier of STREAK_TIERS) {
    if (streakDays >= tier.minDays) {
      active = tier;
    }
  }
  return active;
}

export function getNextStreakMilestone(streakDays: number): {
  nextTarget: number;
  prevTarget: number;
  progressPct: number;
  daysRemaining: number;
} {
  const safeDays = Math.max(0, streakDays);
  const nextMilestone = STREAK_MILESTONES.find((m) => m > safeDays);
  const nextTarget = nextMilestone ?? Math.ceil((safeDays + 1) / 50) * 50;
  const idx = STREAK_MILESTONES.indexOf(nextTarget);
  const prevTarget = idx > 0 ? STREAK_MILESTONES[idx - 1] : 0;

  const span = Math.max(1, nextTarget - prevTarget);
  const withinSpan = Math.max(0, safeDays - prevTarget);
  const progressPct = Math.min(100, Math.max(safeDays > 0 ? 8 : 0, Math.round((withinSpan / span) * 100)));

  return {
    nextTarget,
    prevTarget,
    progressPct,
    daysRemaining: Math.max(0, nextTarget - safeDays),
  };
}

export interface EvaluatedAchievementsResult {
  freeAchievements: EvaluatedAchievement[];
  premiumAchievements: EvaluatedAchievement[];
  newlyQualifiedIds: AchievementId[];
}

export function evaluateUserAchievements(params: {
  user: UserProfile;
  history: SignalHistoryRecord[];
  persistedUnlockedIds: AchievementId[];
  persistedUnlockDates: Partial<Record<AchievementId, string>>;
}): EvaluatedAchievementsResult {
  const { user, history, persistedUnlockedIds, persistedUnlockDates } = params;
  const isPremium = Boolean(user.lifetime_premium) || user.membership_type === 'PREMIUM';

  const totalSignals = history.length;
  const otcSignals = history.filter((r) => r.market === 'OTC').length;
  const liveOrRealSignals = history.filter((r) => r.market === 'REAL' || r.market === 'LIVE').length;
  const winSignals = history.filter((r) => r.result === 'WIN').length;
  const futureSignals = history.filter((r) => r.source === 'FUTURE').length;
  const distinctMarkets = (otcSignals > 0 ? 1 : 0) + (liveOrRealSignals > 0 ? 1 : 0);

  const persistedSet = new Set<AchievementId>(persistedUnlockedIds);
  const newlyQualifiedIds: AchievementId[] = [];

  const evaluated = ACHIEVEMENT_DEFINITIONS.map((def): EvaluatedAchievement => {
    let rawMetric = 0;
    switch (def.id) {
      case 'free_first_signal':
      case 'free_signal_explorer':
      case 'free_market_analyst':
      case 'free_dedicated_trader':
      case 'prem_elite_strategist':
      case 'prem_apex_legend':
        rawMetric = totalSignals;
        break;
      case 'free_otc_specialist':
        rawMetric = otcSignals;
        break;
      case 'free_accuracy_hunter':
      case 'prem_precision_streak':
        rawMetric = winSignals;
        break;
      case 'prem_lifetime_sovereign':
        rawMetric = isPremium ? 1 : 0;
        break;
      case 'prem_multi_market':
        rawMetric = distinctMarkets;
        break;
      case 'prem_future_architect':
        rawMetric = futureSignals;
        break;
    }

    const isPremCategory = def.category === 'PREMIUM';
    const lockedByPlan = isPremCategory && !isPremium;
    const effectiveMetric = lockedByPlan ? 0 : Math.min(def.target, rawMetric);
    const qualifiedNow = !lockedByPlan && rawMetric >= def.target;

    // Never allow a free user to retain or claim a premium achievement
    const alreadyPersisted = !lockedByPlan && persistedSet.has(def.id);
    const unlocked = alreadyPersisted || qualifiedNow;

    if (qualifiedNow && !alreadyPersisted) {
      newlyQualifiedIds.push(def.id);
    }

    const current = unlocked ? def.target : effectiveMetric;
    const progressPct = unlocked
      ? 100
      : Math.min(99, Math.max(0, Math.round((current / def.target) * 100)));

    return {
      ...def,
      current,
      progressPct,
      unlocked,
      unlockedAt: unlocked ? persistedUnlockDates[def.id] : undefined,
      lockedByPlan,
    };
  });

  return {
    freeAchievements: evaluated.filter((a) => a.category === 'FREE'),
    premiumAchievements: evaluated.filter((a) => a.category === 'PREMIUM'),
    newlyQualifiedIds,
  };
}

export interface ExclusiveBadgeDefinition {
  id: ExclusiveBadgeId;
  title: string;
  description: string;
  requirement: string;
  rarity: CollectibleRarity;
  source: 'STREAK' | 'MYSTERY' | 'LEADERBOARD';
  streakDaysReq?: number;
}

export const EXCLUSIVE_BADGE_DEFINITIONS: ExclusiveBadgeDefinition[] = [
  {
    id: 'streak_3_ember',
    title: 'Ember Spark',
    description: 'Ignited consecutive trading discipline for 3 days',
    requirement: 'Reach a 3-day UTC+6 login streak',
    rarity: 'silver',
    source: 'STREAK',
    streakDaysReq: 3,
  },
  {
    id: 'streak_7_flame',
    title: 'Seven-Day Blaze',
    description: 'Sustained full-week market check-in rhythm',
    requirement: 'Reach a 7-day UTC+6 login streak',
    rarity: 'gold',
    source: 'STREAK',
    streakDaysReq: 7,
  },
  {
    id: 'streak_14_nova',
    title: 'Nova Sentinel',
    description: 'Two uninterrupted weeks of verified discipline',
    requirement: 'Reach a 14-day UTC+6 login streak',
    rarity: 'platinum',
    source: 'STREAK',
    streakDaysReq: 14,
  },
  {
    id: 'streak_30_titan',
    title: 'Solar Titan Crest',
    description: 'Full 30-day unbroken streak mastery',
    requirement: 'Reach a 30-day UTC+6 login streak',
    rarity: 'diamond',
    source: 'STREAK',
    streakDaysReq: 30,
  },
  {
    id: 'streak_60_immortal',
    title: 'Immortal Sovereign',
    description: 'Sixty days of relentless daily consistency',
    requirement: 'Reach a 60-day UTC+6 login streak',
    rarity: 'epic',
    source: 'STREAK',
    streakDaysReq: 60,
  },
  {
    id: 'streak_100_eternal',
    title: 'Eternal Century Crown',
    description: 'Century-mark legend of daily precision',
    requirement: 'Reach a 100-day UTC+6 login streak',
    rarity: 'legendary',
    source: 'STREAK',
    streakDaysReq: 100,
  },
  {
    id: 'mbox_lucky_clover',
    title: 'Silver Clover Relic',
    description: 'Recovered from the Daily Mystery Vault',
    requirement: 'Rare drop from Daily Mystery Box',
    rarity: 'silver',
    source: 'MYSTERY',
  },
  {
    id: 'mbox_astral_vault',
    title: 'Golden Astral Seal',
    description: 'Forged inside a golden-tier Mystery Chest',
    requirement: 'Rare drop from Daily Mystery Box',
    rarity: 'gold',
    source: 'MYSTERY',
  },
  {
    id: 'mbox_prism_core',
    title: 'Platinum Prism Core',
    description: 'Refracted crystalline vault artifact',
    requirement: 'Rare drop from Daily Mystery Box',
    rarity: 'platinum',
    source: 'MYSTERY',
  },
  {
    id: 'mbox_celestial_key',
    title: 'Celestial Diamond Key',
    description: 'Ultra-rare faceted key from the Mystery Chest',
    requirement: 'Ultra-rare drop from Daily Mystery Box',
    rarity: 'diamond',
    source: 'MYSTERY',
  },
  {
    id: 'mbox_void_emblem',
    title: 'Epic Void Emblem',
    description: 'Myth-forged obsidian crest unlocked by luck',
    requirement: 'Epic drop from Daily Mystery Box',
    rarity: 'epic',
    source: 'MYSTERY',
  },
  {
    id: 'lb_daily_champion',
    title: '24H Arena Crown',
    description: 'Captured #1 Rank in a 24h UTC+6 Daily Leaderboard cycle',
    requirement: 'Finish 1st on the Daily Leaderboard',
    rarity: 'legendary',
    source: 'LEADERBOARD',
  },
];

export interface StreakMilestoneReward {
  days: number;
  title: string;
  xpReward: number;
  pointsReward: number;
  badgeId: ExclusiveBadgeId;
  rarity: CollectibleRarity;
}

export const STREAK_MILESTONE_REWARDS: StreakMilestoneReward[] = [
  { days: 3, title: '3-Day Ember', xpReward: 80, pointsReward: 40, badgeId: 'streak_3_ember', rarity: 'silver' },
  { days: 7, title: '7-Day Blaze', xpReward: 150, pointsReward: 75, badgeId: 'streak_7_flame', rarity: 'gold' },
  { days: 14, title: '14-Day Nova', xpReward: 220, pointsReward: 110, badgeId: 'streak_14_nova', rarity: 'platinum' },
  { days: 30, title: '30-Day Titan', xpReward: 320, pointsReward: 160, badgeId: 'streak_30_titan', rarity: 'diamond' },
  { days: 60, title: '60-Day Immortal', xpReward: 400, pointsReward: 200, badgeId: 'streak_60_immortal', rarity: 'epic' },
  { days: 100, title: '100-Day Century', xpReward: 500, pointsReward: 250, badgeId: 'streak_100_eternal', rarity: 'legendary' },
];

export function getLevelInfoFromXp(totalXp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(totalXp));
  // Progressive leveling: level L requires (L-1)*200 + 200 XP step
  const xpPerLevel = 250;
  const level = Math.floor(safeXp / xpPerLevel) + 1;
  const currentLevelFloor = (level - 1) * xpPerLevel;
  const within = safeXp - currentLevelFloor;
  const progressPct = Math.min(100, Math.max(0, Math.round((within / xpPerLevel) * 100)));
  return {
    level,
    currentLevelXp: within,
    nextLevelXp: xpPerLevel,
    progressPct,
  };
}

