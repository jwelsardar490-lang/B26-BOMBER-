export type ThemeMode = 'default' | 'light' | 'dark';
export type TradingPlatform = 'QUOTEX' | 'GOLDVEST';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatar_url?: string;
  membership_type: 'FREE' | 'PREMIUM';
  lifetime_premium: boolean;
  theme_preference?: ThemeMode;
  created_at: string;
}

export interface DailyUsage {
  id: string;
  user_id: string;
  usage_date: string; // YYYY-MM-DD in Asia/Dhaka timezone
  signal_count: number;
}

export type PaymentMethod = 'NAGAD' | 'BINANCE';
export type PaymentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface PaymentRequest {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  payment_method: PaymentMethod;
  amount: string;
  transaction_id: string;
  screenshot_url: string;
  status: PaymentStatus;
  created_at: string;
  reviewed_at?: string;
  reviewed_by?: string;
}

export interface Subscription {
  id: string;
  user_id: string;
  plan_type: 'LIFETIME_PREMIUM';
  status: 'ACTIVE';
  is_lifetime: boolean;
  payment_request_id: string;
  approved_at: string;
  approved_by: string;
}

export interface AdminConfig {
  nagad_number: string;
  nagad_price_bdt: string;
  binance_uid: string;
  binance_price_usd: string;
  updated_at?: string;
}

export interface AdminAuditLog {
  id: string;
  action: string;
  target_id: string;
  admin_email: string;
  created_at: string;
}

export type SignalResultStatus = 'WIN' | 'LOSS' | 'MTG' | 'PENDING';
export type SignalMarketType = 'OTC' | 'REAL' | 'LIVE';
export type SignalSourceType = 'LIVE' | 'FUTURE';

export interface SignalHistoryRecord {
  id: string;
  user_id: string;
  pair: string;
  pair_display: string;
  market: SignalMarketType;
  direction: 'CALL' | 'PUT';
  timeframe: string;
  source: SignalSourceType;
  result: SignalResultStatus;
  confidence?: number;
  payout?: number;
  entry_time: string;
  entry_display: string;
  expiry_time?: string;
  usage_date: string;
  external_signal_id?: string;
  created_at: string;
  resolved_at?: string;
}

export type AchievementId =
  | 'free_first_signal'
  | 'free_signal_explorer'
  | 'free_otc_specialist'
  | 'free_accuracy_hunter'
  | 'free_market_analyst'
  | 'free_dedicated_trader'
  | 'prem_lifetime_sovereign'
  | 'prem_multi_market'
  | 'prem_future_architect'
  | 'prem_precision_streak'
  | 'prem_elite_strategist'
  | 'prem_apex_legend';

export type AchievementCategory = 'FREE' | 'PREMIUM';

export interface AccountCollectionState {
  user_id: string;
  collection_enabled: boolean;
  current_streak: number;
  longest_streak: number;
  total_login_days: number;
  streak_points: number;
  last_login_date: string;
  last_login_day: number;
  last_login_at: string;
  unlocked_achievement_ids: AchievementId[];
  achievement_unlock_dates: Partial<Record<AchievementId, string>>;
  updated_at: string;
}

export type SupportTicketCategory =
  | 'Technical Issue'
  | 'Signal Discrepancy'
  | 'Account & Billing'
  | 'Other';

export interface SupportTicketRecord {
  id: string;
  user_id: string;
  category: SupportTicketCategory;
  description: string;
  screenshot_url?: string;
  status: 'OPEN' | 'RESOLVED';
  created_at: string;
}

export interface SecurityEventRecord {
  id: string;
  user_id: string;
  event_type: 'LOGIN';
  device_label: string;
  platform: string;
  auth_provider: string;
  created_at: string;
}

export interface EconomicCalendarEvent {
  id: string;
  title: string;
  country: string;
  currency: string;
  dateIso: string;
  impact: 'High' | 'Medium' | 'Low';
  previous: string;
  forecast: string;
  actual: string;
}

export type ExclusiveBadgeId =
  | 'streak_3_ember'
  | 'streak_7_flame'
  | 'streak_14_nova'
  | 'streak_30_titan'
  | 'streak_60_immortal'
  | 'streak_100_eternal'
  | 'mbox_lucky_clover'
  | 'mbox_astral_vault'
  | 'mbox_prism_core'
  | 'mbox_celestial_key'
  | 'mbox_void_emblem'
  | 'lb_daily_champion';

export type AnyCollectibleBadgeId = AchievementId | ExclusiveBadgeId;

export type CollectibleRarity =
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'epic'
  | 'legendary';

export interface EngagementProfile {
  user_id: string;
  total_xp: number;
  spendable_points: number;
  level: number;
  bonus_signals_available: number;
  bonus_signals_earned_total: number;
  bonus_signals_used_total: number;
  last_mystery_date: string;
  last_mystery_day: number;
  mystery_claims_count: number;
  claimed_streak_milestones: number[];
  unlocked_exclusive_badges: ExclusiveBadgeId[];
  exclusive_badge_dates: Partial<Record<ExclusiveBadgeId, string>>;
  privacy_hide_activity: boolean;
  daily_wins_count: number;
  updated_at: string;
}

export interface MysteryClaimRecord {
  id: string;
  user_id: string;
  claim_date: string;
  claim_day: number;
  reward_type: 'XP' | 'POINTS' | 'BADGE' | 'JACKPOT';
  reward_label: string;
  rarity: CollectibleRarity;
  xp_awarded: number;
  points_awarded: number;
  badge_id?: string;
  claim_token: string;
  claimed_at: string;
}

export type LeaderboardCategory = 'daily' | 'weekly' | 'monthly' | 'all_time';

export interface LeaderboardProfile {
  user_id: string;
  display_name: string;
  avatar_url?: string;
  is_premium: boolean;
  total_xp: number;
  spendable_points: number;
  level: number;
  current_streak: number;
  longest_streak: number;
  badge_count: number;
  unlocked_badge_ids: string[];
  daily_xp: number;
  daily_date: string;
  daily_day: number;
  daily_reached_at_ms: number;
  weekly_xp: number;
  weekly_key: string;
  monthly_xp: number;
  monthly_key: string;
  daily_wins_count: number;
  privacy_hide_activity: boolean;
  updated_at: string;
}

export interface DailyWinnerRecord {
  cycle_date: string;
  cycle_day: number;
  winner_user_id: string;
  winner_name: string;
  winner_avatar?: string;
  winning_xp: number;
  reward_mode: 'BONUS_SIGNALS' | 'SPECIAL_REWARD';
  reward_signals: number;
  reward_xp: number;
  reward_label: string;
  tie_breaker_note: string;
  reward_claimed: boolean;
  finalized_at: string;
}

export type CommunityFeedEventType =
  | 'BADGE_UNLOCK'
  | 'LEVEL_UP'
  | 'STREAK_MILESTONE'
  | 'LEADERBOARD_WIN'
  | 'MYSTERY_REWARD';

export interface CommunityFeedEvent {
  id: string;
  user_id: string;
  display_name: string;
  avatar_url?: string;
  event_type: CommunityFeedEventType;
  title: string;
  badge_id?: string;
  rarity?: CollectibleRarity;
  xp_delta: number;
  is_hidden: boolean;
  created_at: string;
}

export interface EngagementAdminSettings {
  winner_bonus_signals: number;
  winner_reward_mode: 'BONUS_SIGNALS' | 'SPECIAL_REWARD';
  winner_special_reward: string;
  winner_xp_bonus: number;
  mystery_box_enabled: boolean;
  updated_at?: string;
  updated_by?: string;
}
