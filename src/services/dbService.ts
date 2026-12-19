import { User as FirebaseUser } from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  limit,
  orderBy,
  startAfter,
  serverTimestamp,
  writeBatch,
  runTransaction,
  Timestamp,
  QueryDocumentSnapshot,
} from 'firebase/firestore';
import { auth, db, getDhakaDate, handleFirestoreError, OperationType } from '../firebase';
import {
  UserProfile,
  DailyUsage,
  PaymentRequest,
  AdminConfig,
  Subscription,
  SignalHistoryRecord,
  SignalMarketType,
  SignalSourceType,
  SignalResultStatus,
  ThemeMode,
  AchievementId,
  AccountCollectionState,
  SupportTicketCategory,
  SupportTicketRecord,
  SecurityEventRecord,
  ExclusiveBadgeId,
  CollectibleRarity,
  EngagementProfile,
  MysteryClaimRecord,
  LeaderboardCategory,
  LeaderboardProfile,
  DailyWinnerRecord,
  CommunityFeedEvent,
  CommunityFeedEventType,
  EngagementAdminSettings,
} from '../types';
import {
  getLevelInfoFromXp,
  STREAK_MILESTONE_REWARDS,
} from './collectionService';

export const DEFAULT_ENGAGEMENT_ADMIN_SETTINGS: EngagementAdminSettings = {
  winner_bonus_signals: 4,
  winner_reward_mode: 'BONUS_SIGNALS',
  winner_special_reward: 'Daily Champion Crown',
  winner_xp_bonus: 200,
  mystery_box_enabled: true,
};

export const DEFAULT_ADMIN_CONFIG: AdminConfig = {
  nagad_number: '01741838546',
  nagad_price_bdt: '900',
  binance_uid: '1274824626',
  binance_price_usd: '7',
};

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function normalizeThemeMode(val: unknown): ThemeMode | undefined {
  if (val === 'default' || val === 'light' || val === 'dark') {
    return val;
  }
  return undefined;
}

function mapUserDoc(data: Record<string, unknown>, id: string): UserProfile {
  return {
    id: String(data.id || id),
    name: String(data.name || 'Trader'),
    email: String(data.email || ''),
    avatar_url: typeof data.avatar_url === 'string' ? data.avatar_url : '',
    membership_type: data.membership_type === 'PREMIUM' ? 'PREMIUM' : 'FREE',
    lifetime_premium: Boolean(data.lifetime_premium),
    theme_preference: normalizeThemeMode(data.theme_preference),
    created_at: toIsoString(data.created_at),
  };
}

function mapPaymentDoc(data: Record<string, unknown>, id: string): PaymentRequest {
  return {
    id: String(data.id || id),
    user_id: String(data.user_id || ''),
    user_name: String(data.user_name || 'Trader'),
    user_email: String(data.user_email || ''),
    payment_method: data.payment_method === 'BINANCE' ? 'BINANCE' : 'NAGAD',
    amount: String(data.amount || ''),
    transaction_id: String(data.transaction_id || ''),
    screenshot_url: String(data.screenshot_url || ''),
    status:
      data.status === 'APPROVED'
        ? 'APPROVED'
        : data.status === 'REJECTED'
          ? 'REJECTED'
          : 'PENDING',
    created_at: toIsoString(data.created_at),
    reviewed_at: data.reviewed_at ? toIsoString(data.reviewed_at) : undefined,
    reviewed_by: typeof data.reviewed_by === 'string' ? data.reviewed_by : undefined,
  };
}

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/^_+|_+$/g, '');
  return (cleaned || `sig_${Date.now()}`).slice(0, 128);
}

function normalizeMarketType(raw: string | undefined): SignalMarketType {
  const up = String(raw || '').toUpperCase();
  if (up === 'OTC') return 'OTC';
  if (up === 'REAL') return 'REAL';
  return 'LIVE';
}

function normalizeResultStatus(raw: string | undefined): SignalResultStatus {
  const up = String(raw || '').toUpperCase();
  if (up === 'WIN') return 'WIN';
  if (up === 'LOSS') return 'LOSS';
  if (up === 'MTG') return 'MTG';
  return 'PENDING';
}

function mapSignalHistoryDoc(data: Record<string, unknown>, id: string): SignalHistoryRecord {
  return {
    id: String(data.id || id),
    user_id: String(data.user_id || ''),
    pair: String(data.pair || ''),
    pair_display: String(data.pair_display || data.pair || ''),
    market: normalizeMarketType(String(data.market || 'OTC')),
    direction: data.direction === 'PUT' ? 'PUT' : 'CALL',
    timeframe: String(data.timeframe || 'M1'),
    source: data.source === 'FUTURE' ? 'FUTURE' : 'LIVE',
    result: normalizeResultStatus(String(data.result || 'PENDING')),
    confidence: typeof data.confidence === 'number' ? data.confidence : undefined,
    payout: typeof data.payout === 'number' ? data.payout : undefined,
    entry_time: String(data.entry_time || ''),
    entry_display: String(data.entry_display || ''),
    expiry_time: typeof data.expiry_time === 'string' && data.expiry_time ? data.expiry_time : undefined,
    usage_date: String(data.usage_date || getDhakaDate()),
    external_signal_id:
      typeof data.external_signal_id === 'string' && data.external_signal_id
        ? data.external_signal_id
        : undefined,
    created_at: toIsoString(data.created_at),
    resolved_at: data.resolved_at ? toIsoString(data.resolved_at) : undefined,
  };
}

export interface SaveSignalHistoryInput {
  id: string;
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
  usage_date?: string;
  external_signal_id?: string;
}

function buildValidatedSignalPayload(
  userId: string,
  input: SaveSignalHistoryInput
): { cleanId: string; payload: Record<string, unknown> } {
  const cleanId = sanitizeFirestoreId(input.id);
  const cleanUserId = sanitizeFirestoreId(userId);
  const rawDate = input.usage_date && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(input.usage_date)
    ? input.usage_date
    : getDhakaDate();

  const payload: Record<string, unknown> = {
    id: cleanId,
    user_id: cleanUserId,
    pair: (input.pair || input.pair_display || 'EUR/USD').trim().slice(0, 64),
    pair_display: (input.pair_display || input.pair || 'EUR/USD').trim().slice(0, 64),
    market: normalizeMarketType(input.market),
    direction: input.direction === 'PUT' ? 'PUT' : 'CALL',
    timeframe: (input.timeframe || 'M1').trim().slice(0, 16),
    source: input.source === 'FUTURE' ? 'FUTURE' : 'LIVE',
    result: normalizeResultStatus(input.result),
    entry_time: (input.entry_time || new Date().toISOString()).trim().slice(0, 64),
    entry_display: (input.entry_display || '00:00').trim().slice(0, 16),
    usage_date: rawDate,
    created_at: serverTimestamp(),
  };

  if (typeof input.confidence === 'number' && Number.isFinite(input.confidence)) {
    payload.confidence = Math.max(0, Math.min(100, Number(input.confidence)));
  }
  if (typeof input.payout === 'number' && Number.isFinite(input.payout)) {
    payload.payout = Math.max(0, Math.min(100, Number(input.payout)));
  }
  if (input.expiry_time) {
    payload.expiry_time = input.expiry_time.trim().slice(0, 64);
  }
  if (input.external_signal_id) {
    payload.external_signal_id = input.external_signal_id.trim().slice(0, 128);
  }
  if (payload.result !== 'PENDING') {
    payload.resolved_at = serverTimestamp();
  }

  return { cleanId, payload };
}

const pendingSignupNames = new Map<string, string>();

export interface EngagementClock {
  serverUtcMs: number;
  dhakaDate: string;
  dhakaDay: number;
  previousDhakaDate: string;
  previousDhakaDay: number;
  weekKey: string;
  monthKey: string;
  nextResetUtcMs: number;
  msUntilReset: number;
}

export const dbService = {
  setPendingSignupName(email: string, name: string): void {
    const key = email.trim().toLowerCase();
    const cleaned = name.trim().slice(0, 120);
    if (key && cleaned) {
      pendingSignupNames.set(key, cleaned);
    } else if (key) {
      pendingSignupNames.delete(key);
    }
  },

  // Retrieve or create UserProfile for authenticated Firebase user.
  // Never overwrites or downgrades existing subscription / lifetime_premium status.
  async syncAuthenticatedUser(fbUser: FirebaseUser): Promise<UserProfile> {
    const userId = fbUser.uid;
    const userPath = `users/${userId}`;
    const userRef = doc(db, 'users', userId);

    let existingSnap;
    try {
      existingSnap = await getDoc(userRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }

    if (existingSnap && existingSnap.exists()) {
      const profile = mapUserDoc(existingSnap.data() as Record<string, unknown>, userId);

      // Verify permanent subscription entitlement record if present
      if (!profile.lifetime_premium) {
        try {
          const subSnap = await getDoc(doc(db, 'subscriptions', userId));
          if (subSnap.exists() && subSnap.data()?.is_lifetime === true) {
            profile.lifetime_premium = true;
            profile.membership_type = 'PREMIUM';
          }
        } catch {
          // Subscription doc may not exist yet for free accounts
        }
      }

      // Preserve user's custom saved display name and avatar across sessions;
      // never overwrite them with Google's defaults on re-login.
      return profile;
    }

    // Create brand-new FREE account
    const emailKey = (fbUser.email || '').trim().toLowerCase();
    const pendingName = emailKey ? pendingSignupNames.get(emailKey) : undefined;
    if (emailKey) pendingSignupNames.delete(emailKey);

    const name = (pendingName || fbUser.displayName || fbUser.email?.split('@')[0] || 'Trader').slice(0, 120);
    const email = (fbUser.email || '').slice(0, 200);
    const avatar_url = (fbUser.photoURL || '').slice(0, 2000);

    try {
      await setDoc(userRef, {
        id: userId,
        name,
        email,
        avatar_url,
        membership_type: 'FREE',
        lifetime_premium: false,
        created_at: serverTimestamp(),
      });
      const createdSnap = await getDoc(userRef);
      if (createdSnap.exists()) {
        return mapUserDoc(createdSnap.data() as Record<string, unknown>, userId);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }

    return {
      id: userId,
      name,
      email,
      avatar_url,
      membership_type: 'FREE',
      lifetime_premium: false,
      created_at: new Date().toISOString(),
    };
  },

  // Update only display name and avatar for the authenticated owner
  async updateOwnProfile(
    userId: string,
    updates: { name: string; avatar_url: string }
  ): Promise<UserProfile> {
    const trimmedName = updates.name.trim().slice(0, 120);
    if (!trimmedName) {
      throw new Error('Display name cannot be empty.');
    }
    if (updates.avatar_url.length > 50000) {
      throw new Error('Selected profile image is too large. Please choose a smaller image.');
    }

    const userPath = `users/${userId}`;
    const userRef = doc(db, 'users', userId);
    try {
      await updateDoc(userRef, {
        name: trimmedName,
        avatar_url: updates.avatar_url,
      });
      const updatedSnap = await getDoc(userRef);
      if (updatedSnap.exists()) {
        return mapUserDoc(updatedSnap.data() as Record<string, unknown>, userId);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }

    throw new Error('Unable to update profile.');
  },

  // Persist user's selected UI theme preference ('default' | 'light' | 'dark')
  async updateUserTheme(userId: string, theme: ThemeMode): Promise<void> {
    const validTheme: ThemeMode =
      theme === 'light' || theme === 'dark' ? theme : 'default';
    const userPath = `users/${userId}`;
    const userRef = doc(db, 'users', userId);
    try {
      await updateDoc(userRef, { theme_preference: validTheme });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  },

  // Get user's permanent subscription record if any
  async getSubscription(userId: string): Promise<Subscription | null> {
    const path = `subscriptions/${userId}`;
    try {
      const snap = await getDoc(doc(db, 'subscriptions', userId));
      if (!snap.exists()) return null;
      const d = snap.data();
      return {
        id: String(d.id || userId),
        user_id: String(d.user_id || userId),
        plan_type: 'LIFETIME_PREMIUM',
        status: 'ACTIVE',
        is_lifetime: Boolean(d.is_lifetime),
        payment_request_id: String(d.payment_request_id || ''),
        approved_at: toIsoString(d.approved_at),
        approved_by: String(d.approved_by || ''),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  // Get daily usage for user in Asia/Dhaka timezone
  async getDailyUsage(userId: string): Promise<DailyUsage> {
    const today = getDhakaDate();
    const usageRef = doc(db, 'users', userId, 'daily_usage', today);
    const path = `users/${userId}/daily_usage/${today}`;

    try {
      const snap = await getDoc(usageRef);
      if (snap.exists()) {
        const d = snap.data();
        return {
          id: String(d.id || `${userId}_${today}`),
          user_id: String(d.user_id || userId),
          usage_date: String(d.usage_date || today),
          signal_count: Number(d.signal_count || 0),
        };
      }
      return {
        id: `${userId}_${today}`,
        user_id: userId,
        usage_date: today,
        signal_count: 0,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async getBonusSignalsAvailable(userId: string): Promise<number> {
    try {
      const snap = await getDoc(doc(db, 'users', userId, 'engagement_state', 'profile'));
      if (!snap.exists()) return 0;
      return Math.max(0, Number(snap.data()?.bonus_signals_available || 0));
    } catch {
      return 0;
    }
  },

  // Atomically check and increment daily signal usage (uses separate Leaderboard Bonus Signals if normal 4/4 quota is full)
  async checkAndConsumeSignalQuota(userId: string): Promise<{
    allowed: boolean;
    count: number;
    isPremium: boolean;
    usedBonusSignal?: boolean;
    bonusRemaining?: number;
    message?: string;
  }> {
    const userRef = doc(db, 'users', userId);
    let userSnap;
    try {
      userSnap = await getDoc(userRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${userId}`);
    }

    const userData = userSnap?.data();
    let isPremium = Boolean(userData?.lifetime_premium) || userData?.membership_type === 'PREMIUM';
    if (!isPremium) {
      try {
        const subSnap = await getDoc(doc(db, 'subscriptions', userId));
        if (subSnap.exists() && subSnap.data()?.is_lifetime === true) {
          isPremium = true;
        }
      } catch {
        // Subscription doc may not exist
      }
    }

    if (isPremium) {
      return { allowed: true, count: 0, isPremium: true };
    }

    const today = getDhakaDate();
    const usageRef = doc(db, 'users', userId, 'daily_usage', today);
    const engRef = doc(db, 'users', userId, 'engagement_state', 'profile');
    const usagePath = `users/${userId}/daily_usage/${today}`;

    try {
      return await runTransaction(db, async (tx) => {
        const usageSnap = await tx.get(usageRef);
        const currentCount = usageSnap.exists() ? Number(usageSnap.data()?.signal_count || 0) : 0;

        if (currentCount < 4) {
          const nextCount = currentCount + 1;
          if (!usageSnap.exists()) {
            tx.set(usageRef, {
              id: `${userId}_${today}`,
              user_id: userId,
              usage_date: today,
              signal_count: nextCount,
            });
          } else {
            tx.update(usageRef, {
              signal_count: nextCount,
            });
          }
          const engSnap = await tx.get(engRef);
          const bonusAvail = engSnap.exists()
            ? Math.max(0, Number(engSnap.data()?.bonus_signals_available || 0))
            : 0;
          return {
            allowed: true,
            count: nextCount,
            isPremium: false,
            usedBonusSignal: false,
            bonusRemaining: bonusAvail,
          };
        }

        // Normal daily free allowance is 4/4 — check separate bonus signal balance
        const engSnap = await tx.get(engRef);
        const bonusAvail = engSnap.exists()
          ? Math.max(0, Number(engSnap.data()?.bonus_signals_available || 0))
          : 0;
        const bonusUsed = engSnap.exists()
          ? Math.max(0, Number(engSnap.data()?.bonus_signals_used_total || 0))
          : 0;

        if (bonusAvail > 0 && engSnap.exists()) {
          const nextBonusAvail = bonusAvail - 1;
          tx.update(engRef, {
            bonus_signals_available: nextBonusAvail,
            bonus_signals_used_total: bonusUsed + 1,
            updated_at: serverTimestamp(),
          });
          return {
            allowed: true,
            count: currentCount,
            isPremium: false,
            usedBonusSignal: true,
            bonusRemaining: nextBonusAvail,
          };
        }

        return {
          allowed: false,
          count: currentCount,
          isPremium: false,
          bonusRemaining: 0,
          message:
            'Daily free limit (4 / 4) reached. Resets at 00:00 Asia/Dhaka time or upgrade to Lifetime Premium.',
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, usagePath);
    }
  },

  // Submit manual payment verification request
  async submitPaymentRequest(params: {
    user_id: string;
    user_name: string;
    user_email: string;
    payment_method: 'NAGAD' | 'BINANCE';
    amount: string;
    transaction_id: string;
    screenshot_url: string;
  }): Promise<string> {
    // Strictly block lifetime users from submitting any second subscription payment
    const [userSnap, subSnap, existingReqs] = await Promise.all([
      getDoc(doc(db, 'users', params.user_id)),
      getDoc(doc(db, 'subscriptions', params.user_id)).catch(() => null),
      this.getUserPaymentRequests(params.user_id),
    ]);

    const userData = userSnap.data();
    if (
      Boolean(userData?.lifetime_premium) ||
      userData?.membership_type === 'PREMIUM' ||
      (subSnap && subSnap.exists()) ||
      existingReqs.some((r) => r.status === 'APPROVED')
    ) {
      throw new Error(
        'Your account already has a permanent Lifetime Premium subscription and cannot submit another payment.'
      );
    }

    if (existingReqs.some((r) => r.status === 'PENDING')) {
      throw new Error('You already have a pending payment verification request under review.');
    }
    if (
      existingReqs.some(
        (r) => r.transaction_id.toLowerCase() === params.transaction_id.trim().toLowerCase()
      )
    ) {
      throw new Error('This Transaction ID has already been submitted.');
    }

    const requestId = `pay_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const path = `payment_requests/${requestId}`;
    try {
      await setDoc(doc(db, 'payment_requests', requestId), {
        id: requestId,
        user_id: params.user_id,
        user_name: params.user_name.slice(0, 120),
        user_email: params.user_email.slice(0, 200),
        payment_method: params.payment_method,
        amount: params.amount.slice(0, 40),
        transaction_id: params.transaction_id.trim().slice(0, 100),
        screenshot_url: params.screenshot_url,
        status: 'PENDING',
        created_at: serverTimestamp(),
      });
      return requestId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  // Get payment requests belonging to a specific user
  async getUserPaymentRequests(userId: string): Promise<PaymentRequest[]> {
    const path = 'payment_requests';
    try {
      const q = query(
        collection(db, path),
        where('user_id', '==', userId),
        limit(25)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapPaymentDoc(d.data() as Record<string, unknown>, d.id))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  // Get payment configuration (Nagad / Binance UID)
  async getPaymentConfig(): Promise<AdminConfig> {
    if (!auth.currentUser) return DEFAULT_ADMIN_CONFIG;
    const path = 'admin_config/payment_settings';
    try {
      const snap = await getDoc(doc(db, 'admin_config', 'payment_settings'));
      if (snap.exists()) {
        const d = snap.data();
        return {
          nagad_number: String(d.nagad_number || DEFAULT_ADMIN_CONFIG.nagad_number),
          nagad_price_bdt: String(d.nagad_price_bdt || DEFAULT_ADMIN_CONFIG.nagad_price_bdt),
          binance_uid: String(d.binance_uid || DEFAULT_ADMIN_CONFIG.binance_uid),
          binance_price_usd: String(d.binance_price_usd || DEFAULT_ADMIN_CONFIG.binance_price_usd),
          updated_at: d.updated_at ? toIsoString(d.updated_at) : undefined,
        };
      }
      return DEFAULT_ADMIN_CONFIG;
    } catch {
      return DEFAULT_ADMIN_CONFIG;
    }
  },

  // --- ADMIN OPERATIONS (Protected by both backend Access Key session AND Firestore RBAC rules) ---

  async getAdminAuthStatus(): Promise<{ setupRequired: boolean }> {
    try {
      const res = await fetch('/api/admin/auth-status', { credentials: 'include' });
      const data = await res.json();
      return { setupRequired: Boolean(data.setupRequired) };
    } catch {
      return { setupRequired: false };
    }
  },

  async claimAdminPasswordServer(accessKey: string): Promise<{
    ok: boolean;
    error?: string;
    setupRequired?: boolean;
  }> {
    const res = await fetch('/api/admin/claim-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ accessKey }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || 'Unable to set Admin password.',
        setupRequired: Boolean(data.setupRequired),
      };
    }
    return { ok: true };
  },

  async verifyAdminKeyServer(accessKey: string): Promise<{
    ok: boolean;
    error?: string;
    setupRequired?: boolean;
  }> {
    const res = await fetch('/api/admin/verify-key', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ accessKey }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || 'Admin authorization failed.',
        setupRequired: Boolean(data.setupRequired),
      };
    }
    return { ok: true };
  },

  async checkAdminSessionServer(): Promise<boolean> {
    try {
      const res = await fetch('/api/admin/session', { credentials: 'include' });
      const data = await res.json();
      return Boolean(data.authenticated);
    } catch {
      return false;
    }
  },

  async logoutAdminServer(): Promise<void> {
    try {
      await fetch('/api/admin/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // Ignore network errors during logout cleanup
    }
  },

  async getAllPaymentRequests(): Promise<PaymentRequest[]> {
    const path = 'payment_requests';
    try {
      const q = query(collection(db, path), orderBy('created_at', 'desc'), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => mapPaymentDoc(d.data() as Record<string, unknown>, d.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async getAllUsers(): Promise<UserProfile[]> {
    const path = 'users';
    try {
      const q = query(collection(db, path), limit(200));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapUserDoc(d.data() as Record<string, unknown>, d.id))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  // Atomic batch approval or rejection + audit log + permanent Lifetime Premium entitlement
  async reviewPaymentRequest(
    request: PaymentRequest,
    decision: 'APPROVED' | 'REJECTED',
    adminEmail: string
  ): Promise<void> {
    if (request.status !== 'PENDING') {
      throw new Error('Only pending requests can be reviewed.');
    }

    const reviewerEmail = auth.currentUser?.email || adminEmail;
    const batch = writeBatch(db);
    const reqRef = doc(db, 'payment_requests', request.id);
    const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const logRef = doc(db, 'admin_audit_logs', logId);

    batch.update(reqRef, {
      status: decision,
      reviewed_at: serverTimestamp(),
      reviewed_by: reviewerEmail,
    });

    if (decision === 'APPROVED') {
      const userRef = doc(db, 'users', request.user_id);
      const subRef = doc(db, 'subscriptions', request.user_id);

      const [existingUserSnap, existingSub] = await Promise.all([
        getDoc(userRef),
        getDoc(subRef),
      ]);

      if (existingSub.exists() || existingUserSnap.data()?.lifetime_premium === true) {
        throw new Error(
          'This user already holds an active Lifetime Premium subscription. Reject duplicate requests instead.'
        );
      }

      batch.update(userRef, {
        membership_type: 'PREMIUM',
        lifetime_premium: true,
      });

      batch.set(subRef, {
        id: request.user_id,
        user_id: request.user_id,
        plan_type: 'LIFETIME_PREMIUM',
        status: 'ACTIVE',
        is_lifetime: true,
        payment_request_id: request.id,
        approved_at: serverTimestamp(),
        approved_by: reviewerEmail,
      });
    }

    batch.set(logRef, {
      id: logId,
      action: decision === 'APPROVED' ? 'APPROVE_PAYMENT' : 'REJECT_PAYMENT',
      target_id: request.id,
      admin_email: reviewerEmail,
      created_at: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `payment_requests/${request.id}`);
    }
  },

  async savePaymentConfig(config: AdminConfig, adminEmail: string): Promise<void> {
    const path = 'admin_config/payment_settings';
    const batch = writeBatch(db);
    const configRef = doc(db, 'admin_config', 'payment_settings');
    const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const logRef = doc(db, 'admin_audit_logs', logId);

    batch.set(configRef, {
      nagad_number: config.nagad_number.trim(),
      nagad_price_bdt: config.nagad_price_bdt.trim(),
      binance_uid: config.binance_uid.trim(),
      binance_price_usd: config.binance_price_usd.trim(),
      updated_at: serverTimestamp(),
    });

    batch.set(logRef, {
      id: logId,
      action: 'UPDATE_PAYMENT_CONFIG',
      target_id: 'payment_settings',
      admin_email: adminEmail,
      created_at: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  // --- SIGNAL HISTORY OPERATIONS (Per-User Isolated Collection) ---

  async saveSignalHistoryRecord(
    userId: string,
    input: SaveSignalHistoryInput
  ): Promise<SignalHistoryRecord> {
    const { cleanId, payload } = buildValidatedSignalPayload(userId, input);
    const path = `users/${userId}/signal_history/${cleanId}`;
    const ref = doc(db, 'users', userId, 'signal_history', cleanId);

    try {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        const existingRecord = mapSignalHistoryDoc(
          existingSnap.data() as Record<string, unknown>,
          cleanId
        );
        if (existingRecord.result === 'PENDING' && payload.result !== 'PENDING') {
          await updateDoc(ref, {
            result: payload.result,
            resolved_at: serverTimestamp(),
          });
          return {
            ...existingRecord,
            result: payload.result as SignalResultStatus,
            resolved_at: new Date().toISOString(),
          };
        }
        return existingRecord;
      }

      await setDoc(ref, payload);
      const createdSnap = await getDoc(ref);
      if (createdSnap.exists()) {
        return mapSignalHistoryDoc(createdSnap.data() as Record<string, unknown>, cleanId);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }

    return {
      id: cleanId,
      user_id: userId,
      pair: String(payload.pair),
      pair_display: String(payload.pair_display),
      market: payload.market as SignalMarketType,
      direction: payload.direction as 'CALL' | 'PUT',
      timeframe: String(payload.timeframe),
      source: payload.source as SignalSourceType,
      result: payload.result as SignalResultStatus,
      confidence: typeof payload.confidence === 'number' ? payload.confidence : undefined,
      payout: typeof payload.payout === 'number' ? payload.payout : undefined,
      entry_time: String(payload.entry_time),
      entry_display: String(payload.entry_display),
      expiry_time: typeof payload.expiry_time === 'string' ? payload.expiry_time : undefined,
      usage_date: String(payload.usage_date),
      external_signal_id:
        typeof payload.external_signal_id === 'string' ? payload.external_signal_id : undefined,
      created_at: new Date().toISOString(),
    };
  },

  async saveSignalHistoryBatch(
    userId: string,
    inputs: SaveSignalHistoryInput[]
  ): Promise<void> {
    if (!inputs.length) return;
    const basePath = `users/${userId}/signal_history`;
    try {
      for (let i = 0; i < inputs.length; i += 400) {
        const chunk = inputs.slice(i, i + 400);
        const batch = writeBatch(db);
        let ops = 0;
        for (const item of chunk) {
          const { cleanId, payload } = buildValidatedSignalPayload(userId, item);
          const ref = doc(db, 'users', userId, 'signal_history', cleanId);
          const existingSnap = await getDoc(ref);
          if (!existingSnap.exists()) {
            batch.set(ref, payload);
            ops += 1;
          }
        }
        if (ops > 0) {
          await batch.commit();
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, basePath);
    }
  },

  async updateSignalHistoryResult(
    userId: string,
    recordId: string,
    result: 'WIN' | 'LOSS' | 'MTG'
  ): Promise<void> {
    const cleanId = sanitizeFirestoreId(recordId);
    const path = `users/${userId}/signal_history/${cleanId}`;
    const ref = doc(db, 'users', userId, 'signal_history', cleanId);

    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) return;
      if (snap.data()?.result !== 'PENDING') return;
      await updateDoc(ref, {
        result,
        resolved_at: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async getUserSignalHistory(
    userId: string,
    pageSize = 100,
    cursorDoc: QueryDocumentSnapshot | null = null
  ): Promise<{
    records: SignalHistoryRecord[];
    lastDoc: QueryDocumentSnapshot | null;
    hasMore: boolean;
  }> {
    const path = `users/${userId}/signal_history`;
    try {
      const colRef = collection(db, 'users', userId, 'signal_history');
      const q = cursorDoc
        ? query(colRef, orderBy('created_at', 'desc'), startAfter(cursorDoc), limit(pageSize + 1))
        : query(colRef, orderBy('created_at', 'desc'), limit(pageSize + 1));

      const snap = await getDocs(q);
      const hasMore = snap.docs.length > pageSize;
      const slicedDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
      const records = slicedDocs.map((d) =>
        mapSignalHistoryDoc(d.data() as Record<string, unknown>, d.id)
      );

      return {
        records,
        lastDoc: slicedDocs.length > 0 ? slicedDocs[slicedDocs.length - 1] : null,
        hasMore,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async deleteSignalHistoryRecord(userId: string, recordId: string): Promise<void> {
    const cleanId = sanitizeFirestoreId(recordId);
    const path = `users/${userId}/signal_history/${cleanId}`;
    try {
      await deleteDoc(doc(db, 'users', userId, 'signal_history', cleanId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async deleteSignalHistoryBatch(userId: string, recordIds: string[]): Promise<void> {
    if (!recordIds.length) return;
    const basePath = `users/${userId}/signal_history`;
    try {
      const uniqueIds = Array.from(new Set(recordIds.map((id) => sanitizeFirestoreId(id))));
      for (let i = 0; i < uniqueIds.length; i += 450) {
        const chunk = uniqueIds.slice(i, i + 450);
        const batch = writeBatch(db);
        for (const id of chunk) {
          batch.delete(doc(db, 'users', userId, 'signal_history', id));
        }
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, basePath);
    }
  },

  async clearUserSignalHistory(userId: string): Promise<number> {
    const basePath = `users/${userId}/signal_history`;
    let deletedCount = 0;
    try {
      const colRef = collection(db, 'users', userId, 'signal_history');
      while (true) {
        const snap = await getDocs(query(colRef, limit(450)));
        if (snap.empty) break;
        const batch = writeBatch(db);
        snap.docs.forEach((d) => {
          batch.delete(d.ref);
        });
        await batch.commit();
        deletedCount += snap.size;
        if (snap.size < 450) break;
      }
      return deletedCount;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, basePath);
    }
  },

  // --- DIGITAL COLLECTION & SERVER-VALIDATED LOGIN STREAK ---

  async fetchAuthoritativeDhakaClock(): Promise<{
    dhakaDate: string;
    dhakaDay: number;
  }> {
    const res = await fetch('/api/collection/server-time', {
      cache: 'no-store',
      credentials: 'include',
    });
    if (!res.ok) {
      throw new Error(`Unable to verify server clock (${res.status}).`);
    }
    const data = (await res.json()) as {
      ok?: boolean;
      dhakaDate?: string;
      dhakaDay?: number;
    };
    if (
      !data.ok ||
      typeof data.dhakaDate !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(data.dhakaDate) ||
      typeof data.dhakaDay !== 'number' ||
      !Number.isInteger(data.dhakaDay)
    ) {
      throw new Error('Invalid server clock payload.');
    }
    return {
      dhakaDate: data.dhakaDate,
      dhakaDay: data.dhakaDay,
    };
  },

  async getCollectionState(userId: string): Promise<AccountCollectionState | null> {
    const path = `users/${userId}/collection_state/profile`;
    try {
      const snap = await getDoc(doc(db, 'users', userId, 'collection_state', 'profile'));
      if (!snap.exists()) return null;
      const d = snap.data() as Record<string, unknown>;
      return mapCollectionStateDoc(d, userId);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async recordDailyLoginStreak(userId: string): Promise<AccountCollectionState | null> {
    if (!auth.currentUser || auth.currentUser.uid !== userId) return null;
    const path = `users/${userId}/collection_state/profile`;
    const ref = doc(db, 'users', userId, 'collection_state', 'profile');

    const runCheckIn = async (): Promise<AccountCollectionState> => {
      const clock = await this.fetchAuthoritativeDhakaClock();
      return await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          const initialPayload = {
            user_id: userId,
            collection_enabled: false,
            current_streak: 1,
            longest_streak: 1,
            total_login_days: 1,
            streak_points: 1,
            last_login_date: clock.dhakaDate,
            last_login_day: clock.dhakaDay,
            last_login_at: serverTimestamp(),
            unlocked_achievement_ids: [] as AchievementId[],
            achievement_unlock_dates: {} as Record<string, string>,
            updated_at: serverTimestamp(),
          };
          tx.set(ref, initialPayload);
          const nowIso = new Date().toISOString();
          return {
            user_id: userId,
            collection_enabled: false,
            current_streak: 1,
            longest_streak: 1,
            total_login_days: 1,
            streak_points: 1,
            last_login_date: clock.dhakaDate,
            last_login_day: clock.dhakaDay,
            last_login_at: nowIso,
            unlocked_achievement_ids: [],
            achievement_unlock_dates: {},
            updated_at: nowIso,
          };
        }

        const existing = mapCollectionStateDoc(snap.data() as Record<string, unknown>, userId);
        // Same calendar day (Asia/Dhaka): do not increment streak or points again
        if (existing.last_login_day >= clock.dhakaDay) {
          return existing;
        }

        const isConsecutive = clock.dhakaDay === existing.last_login_day + 1;
        const nextStreak = isConsecutive ? existing.current_streak + 1 : 1;
        const nextLongest = Math.max(existing.longest_streak, nextStreak);
        const nextTotalDays = existing.total_login_days + 1;
        const nextPoints = existing.streak_points + 1;

        tx.update(ref, {
          current_streak: nextStreak,
          longest_streak: nextLongest,
          total_login_days: nextTotalDays,
          streak_points: nextPoints,
          last_login_date: clock.dhakaDate,
          last_login_day: clock.dhakaDay,
          last_login_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });

        const nowIso = new Date().toISOString();
        return {
          ...existing,
          current_streak: nextStreak,
          longest_streak: nextLongest,
          total_login_days: nextTotalDays,
          streak_points: nextPoints,
          last_login_date: clock.dhakaDate,
          last_login_day: clock.dhakaDay,
          last_login_at: nowIso,
          updated_at: nowIso,
        };
      });
    };

    try {
      return await runCheckIn();
    } catch (err) {
      // Retry once if a midnight Asia/Dhaka transition occurred between /server-time and Firestore request.time
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
        try {
          return await runCheckIn();
        } catch (retryErr) {
          handleFirestoreError(retryErr, OperationType.WRITE, path);
        }
      }
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async setCollectionTogglePreference(userId: string, enabled: boolean): Promise<void> {
    const path = `users/${userId}/collection_state/profile`;
    const ref = doc(db, 'users', userId, 'collection_state', 'profile');
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await this.recordDailyLoginStreak(userId);
      }
      await updateDoc(ref, {
        collection_enabled: Boolean(enabled),
        updated_at: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async syncVerifiedAchievements(
    userId: string,
    newlyQualifiedIds: AchievementId[],
    unlockDateLabel: string
  ): Promise<void> {
    if (!newlyQualifiedIds.length) return;
    const path = `users/${userId}/collection_state/profile`;
    const ref = doc(db, 'users', userId, 'collection_state', 'profile');
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const existing = mapCollectionStateDoc(snap.data() as Record<string, unknown>, userId);
        const mergedSet = new Set<AchievementId>(existing.unlocked_achievement_ids);
        const nextDates: Partial<Record<AchievementId, string>> = {
          ...existing.achievement_unlock_dates,
        };
        let changed = false;
        for (const id of newlyQualifiedIds) {
          if (!mergedSet.has(id)) {
            mergedSet.add(id);
            nextDates[id] = nextDates[id] || unlockDateLabel;
            changed = true;
          }
        }
        if (!changed) return;
        tx.update(ref, {
          unlocked_achievement_ids: Array.from(mergedSet),
          achievement_unlock_dates: nextDates,
          updated_at: serverTimestamp(),
        });
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // --- HELP & SUPPORT TICKETS (PER-USER FIRESTORE SUBCOLLECTION) ---

  async submitSupportTicket(
    userId: string,
    input: {
      category: SupportTicketCategory;
      description: string;
      screenshot_url?: string;
    }
  ): Promise<SupportTicketRecord> {
    if (!auth.currentUser || auth.currentUser.uid !== userId) {
      throw new Error('Authentication required to submit a support report.');
    }
    const cleanDesc = input.description.trim().slice(0, 2000);
    if (cleanDesc.length < 10) {
      throw new Error('Description must be at least 10 characters long.');
    }
    const ticketId = `tkt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const path = `users/${userId}/support_tickets/${ticketId}`;
    const payload: Record<string, unknown> = {
      id: ticketId,
      user_id: userId,
      category: input.category,
      description: cleanDesc,
      status: 'OPEN',
      created_at: serverTimestamp(),
    };
    if (
      typeof input.screenshot_url === 'string' &&
      input.screenshot_url.length >= 10 &&
      input.screenshot_url.length <= 200000
    ) {
      payload.screenshot_url = input.screenshot_url;
    }
    try {
      await setDoc(doc(db, 'users', userId, 'support_tickets', ticketId), payload);
      return {
        id: ticketId,
        user_id: userId,
        category: input.category,
        description: cleanDesc,
        screenshot_url: typeof payload.screenshot_url === 'string' ? payload.screenshot_url : undefined,
        status: 'OPEN',
        created_at: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async getUserSupportTickets(userId: string): Promise<SupportTicketRecord[]> {
    const basePath = `users/${userId}/support_tickets`;
    try {
      const q = query(
        collection(db, 'users', userId, 'support_tickets'),
        orderBy('created_at', 'desc'),
        limit(15)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: String(data.id || d.id),
          user_id: String(data.user_id || userId),
          category: (data.category as SupportTicketCategory) || 'Technical Issue',
          description: String(data.description || ''),
          screenshot_url: typeof data.screenshot_url === 'string' ? data.screenshot_url : undefined,
          status: data.status === 'RESOLVED' ? 'RESOLVED' : 'OPEN',
          created_at: toIsoString(data.created_at),
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, basePath);
    }
  },

  // --- SECURITY CENTER (REAL LOGIN ACTIVITY & SESSION METADATA) ---

  async recordSecurityLoginEvent(fbUser: FirebaseUser): Promise<void> {
    if (!auth.currentUser || auth.currentUser.uid !== fbUser.uid) return;
    const sessionFlagKey = `b26_sec_logged_${fbUser.uid}`;
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(sessionFlagKey) === '1') {
        return;
      }
    } catch {
      // Ignore sessionStorage restrictions
    }

    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isAndroid = /Android/i.test(ua);
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isWindows = /Windows/i.test(ua);
    const isMac = /Macintosh|Mac OS/i.test(ua);
    const platform = isAndroid
      ? 'Android Mobile'
      : isIos
        ? 'iOS Mobile'
        : isWindows
          ? 'Windows Desktop'
          : isMac
            ? 'macOS Desktop'
            : 'Web Client';

    const browser = /Edg\//i.test(ua)
      ? 'Edge'
      : /Chrome\//i.test(ua)
        ? 'Chrome'
        : /Firefox\//i.test(ua)
          ? 'Firefox'
          : /Safari\//i.test(ua)
            ? 'Safari'
            : 'Browser';

    const deviceLabel = `${platform} · ${browser}`.slice(0, 120);
    const providerId = fbUser.providerData?.[0]?.providerId || 'password';
    const authProvider =
      providerId === 'google.com' ? 'Google OAuth' : providerId === 'password' ? 'Email/Password' : providerId;

    const eventId = `login_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `users/${fbUser.uid}/security_events/${eventId}`;

    try {
      await setDoc(doc(db, 'users', fbUser.uid, 'security_events', eventId), {
        id: eventId,
        user_id: fbUser.uid,
        event_type: 'LOGIN',
        device_label: deviceLabel,
        platform: platform.slice(0, 60),
        auth_provider: authProvider.slice(0, 60),
        created_at: serverTimestamp(),
      });
      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem(sessionFlagKey, '1');
        }
      } catch {
        // Ignore sessionStorage restrictions
      }
    } catch (error) {
      console.warn('Security login activity notice:', path, error);
    }
  },

  async getUserSecurityEvents(userId: string): Promise<SecurityEventRecord[]> {
    const basePath = `users/${userId}/security_events`;
    try {
      const q = query(
        collection(db, 'users', userId, 'security_events'),
        orderBy('created_at', 'desc'),
        limit(12)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: String(data.id || d.id),
          user_id: String(data.user_id || userId),
          event_type: 'LOGIN',
          device_label: String(data.device_label || 'Web Client'),
          platform: String(data.platform || 'Web'),
          auth_provider: String(data.auth_provider || 'Authenticated'),
          created_at: toIsoString(data.created_at),
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, basePath);
    }
  },

  // --- DAILY ENGAGEMENT, MYSTERY BOX, LEADERBOARD & COMMUNITY FEED ---

  async getEngagementClock(): Promise<EngagementClock> {
    const res = await fetch('/api/engagement/clock', { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Clock sync failed (${res.status}).`);
    }
    const data = await res.json();
    if (!data?.ok) {
      throw new Error('Invalid server clock response.');
    }
    return data;
  },

  async getEngagementAdminSettings(): Promise<EngagementAdminSettings> {
    const path = 'admin_config/engagement_settings';
    try {
      const snap = await getDoc(doc(db, 'admin_config', 'engagement_settings'));
      if (!snap.exists()) return DEFAULT_ENGAGEMENT_ADMIN_SETTINGS;
      const d = snap.data() as Record<string, unknown>;
      return {
        winner_bonus_signals: Math.min(20, Math.max(1, Number(d.winner_bonus_signals || 4))),
        winner_reward_mode: d.winner_reward_mode === 'SPECIAL_REWARD' ? 'SPECIAL_REWARD' : 'BONUS_SIGNALS',
        winner_special_reward:
          typeof d.winner_special_reward === 'string' ? d.winner_special_reward : 'Daily Champion Crown',
        winner_xp_bonus: Math.min(500, Math.max(0, Number(d.winner_xp_bonus ?? 200))),
        mystery_box_enabled: d.mystery_box_enabled !== false,
        updated_at: d.updated_at ? toIsoString(d.updated_at) : undefined,
        updated_by: typeof d.updated_by === 'string' ? d.updated_by : undefined,
      };
    } catch {
      return DEFAULT_ENGAGEMENT_ADMIN_SETTINGS;
    }
  },

  async saveEngagementAdminSettings(
    settings: EngagementAdminSettings,
    adminEmail: string
  ): Promise<void> {
    const path = 'admin_config/engagement_settings';
    const ref = doc(db, 'admin_config', 'engagement_settings');
    try {
      await setDoc(ref, {
        winner_bonus_signals: Math.min(20, Math.max(1, Math.floor(Number(settings.winner_bonus_signals) || 4))),
        winner_reward_mode:
          settings.winner_reward_mode === 'SPECIAL_REWARD' ? 'SPECIAL_REWARD' : 'BONUS_SIGNALS',
        winner_special_reward: (settings.winner_special_reward || '').trim().slice(0, 120),
        winner_xp_bonus: Math.min(500, Math.max(0, Math.floor(Number(settings.winner_xp_bonus) || 0))),
        mystery_box_enabled: Boolean(settings.mystery_box_enabled),
        updated_at: serverTimestamp(),
        updated_by: adminEmail.slice(0, 200),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async getEngagementProfile(userId: string): Promise<EngagementProfile | null> {
    const path = `users/${userId}/engagement_state/profile`;
    try {
      const snap = await getDoc(doc(db, 'users', userId, 'engagement_state', 'profile'));
      if (!snap.exists()) return null;
      return mapEngagementProfileDoc(snap.data() as Record<string, unknown>, userId);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async ensureEngagementAndLeaderboard(user: UserProfile): Promise<{
    engagement: EngagementProfile;
    collection: AccountCollectionState | null;
  }> {
    const [clock, colState] = await Promise.all([
      this.getEngagementClock(),
      this.getCollectionState(user.id).catch(() => null),
    ]);

    const engRef = doc(db, 'users', user.id, 'engagement_state', 'profile');
    const lbRef = doc(db, 'leaderboard_profiles', user.id);
    const isPremium = Boolean(user.lifetime_premium) || user.membership_type === 'PREMIUM';

    const existingEngSnap = await getDoc(engRef);
    let engagement: EngagementProfile;

    if (!existingEngSnap.exists()) {
      const starterXp = colState ? Math.min(200, Math.max(10, colState.total_login_days * 15)) : 15;
      const starterLevel = getLevelInfoFromXp(starterXp).level;
      const initialDoc = {
        user_id: user.id,
        total_xp: starterXp,
        spendable_points: starterXp,
        level: starterLevel,
        bonus_signals_available: 0,
        bonus_signals_earned_total: 0,
        bonus_signals_used_total: 0,
        last_mystery_date: '',
        last_mystery_day: 0,
        mystery_claims_count: 0,
        claimed_streak_milestones: [] as number[],
        unlocked_exclusive_badges: [] as ExclusiveBadgeId[],
        exclusive_badge_dates: {} as Record<string, string>,
        privacy_hide_activity: false,
        daily_wins_count: 0,
        updated_at: serverTimestamp(),
      };
      await setDoc(engRef, initialDoc);
      engagement = mapEngagementProfileDoc(
        { ...initialDoc, updated_at: new Date().toISOString() },
        user.id
      );
    } else {
      engagement = mapEngagementProfileDoc(
        existingEngSnap.data() as Record<string, unknown>,
        user.id
      );
    }

    const achievementBadges = colState?.unlocked_achievement_ids ?? [];
    const combinedBadges = Array.from(
      new Set([...achievementBadges, ...engagement.unlocked_exclusive_badges])
    ).slice(0, 28);

    const lbSnap = await getDoc(lbRef);
    if (!lbSnap.exists()) {
      await setDoc(lbRef, {
        user_id: user.id,
        display_name: (user.name || 'Trader').slice(0, 120),
        avatar_url: (user.avatar_url || '').slice(0, 50000),
        is_premium: isPremium,
        total_xp: engagement.total_xp,
        spendable_points: engagement.spendable_points,
        level: engagement.level,
        current_streak: colState?.current_streak ?? 1,
        longest_streak: colState?.longest_streak ?? 1,
        badge_count: combinedBadges.length,
        unlocked_badge_ids: combinedBadges,
        daily_xp: Math.min(500, engagement.total_xp),
        daily_date: clock.dhakaDate,
        daily_day: clock.dhakaDay,
        daily_reached_at_ms: clock.serverUtcMs,
        weekly_xp: Math.min(500, engagement.total_xp),
        weekly_key: clock.weekKey,
        monthly_xp: Math.min(500, engagement.total_xp),
        monthly_key: clock.monthKey,
        daily_wins_count: engagement.daily_wins_count,
        privacy_hide_activity: engagement.privacy_hide_activity,
        updated_at: serverTimestamp(),
      });
    }

    return { engagement, collection: colState };
  },

  async awardEngagementDelta(params: {
    user: UserProfile;
    xpDelta: number;
    pointsDelta: number;
    unlockBadgeId?: ExclusiveBadgeId;
    streakMilestoneDay?: number;
    feedEvent?: {
      event_type: CommunityFeedEventType;
      title: string;
      badge_id?: string;
      rarity?: CollectibleRarity;
    };
  }): Promise<EngagementProfile> {
    const { user } = params;
    const safeXpDelta = Math.min(450, Math.max(0, Math.floor(params.xpDelta)));
    const safePtsDelta = Math.min(250, Math.max(0, Math.floor(params.pointsDelta)));

    const ensured = await this.ensureEngagementAndLeaderboard(user);
    const clock = await this.getEngagementClock();
    const engRef = doc(db, 'users', user.id, 'engagement_state', 'profile');
    const lbRef = doc(db, 'leaderboard_profiles', user.id);
    const isPremium = Boolean(user.lifetime_premium) || user.membership_type === 'PREMIUM';

    const result = await runTransaction(db, async (tx) => {
      const [engSnap, lbSnap] = await Promise.all([tx.get(engRef), tx.get(lbRef)]);
      const curEng = engSnap.exists()
        ? mapEngagementProfileDoc(engSnap.data() as Record<string, unknown>, user.id)
        : ensured.engagement;

      const prevLevel = curEng.level;
      const nextXp = curEng.total_xp + safeXpDelta;
      const nextPts = curEng.spendable_points + safePtsDelta;
      const nextLevel = getLevelInfoFromXp(nextXp).level;

      const badgeSet = new Set<ExclusiveBadgeId>(curEng.unlocked_exclusive_badges);
      const badgeDates: Partial<Record<ExclusiveBadgeId, string>> = {
        ...curEng.exclusive_badge_dates,
      };
      if (params.unlockBadgeId && !badgeSet.has(params.unlockBadgeId)) {
        badgeSet.add(params.unlockBadgeId);
        badgeDates[params.unlockBadgeId] = clock.dhakaDate;
      }

      const milestoneSet = new Set<number>(curEng.claimed_streak_milestones);
      if (
        typeof params.streakMilestoneDay === 'number' &&
        params.streakMilestoneDay > 0 &&
        !milestoneSet.has(params.streakMilestoneDay)
      ) {
        milestoneSet.add(params.streakMilestoneDay);
      }

      const nextUnlockedExcl = Array.from(badgeSet);
      const achIds = ensured.collection?.unlocked_achievement_ids ?? [];
      const combinedBadges = Array.from(new Set([...achIds, ...nextUnlockedExcl])).slice(0, 28);

      tx.update(engRef, {
        total_xp: nextXp,
        spendable_points: nextPts,
        level: nextLevel,
        claimed_streak_milestones: Array.from(milestoneSet).sort((a, b) => a - b),
        unlocked_exclusive_badges: nextUnlockedExcl,
        exclusive_badge_dates: badgeDates,
        updated_at: serverTimestamp(),
      });

      const lbData = lbSnap.exists() ? (lbSnap.data() as Record<string, unknown>) : null;
      const curDailyDay = Number(lbData?.daily_day || 0);
      const curDailyXp = curDailyDay === clock.dhakaDay ? Number(lbData?.daily_xp || 0) : 0;
      const curWeeklyXp =
        lbData?.weekly_key === clock.weekKey ? Number(lbData?.weekly_xp || 0) : 0;
      const curMonthlyXp =
        lbData?.monthly_key === clock.monthKey ? Number(lbData?.monthly_xp || 0) : 0;

      const nextDailyXp = Math.min(5000, curDailyXp + safeXpDelta);
      const lbPayload = {
        user_id: user.id,
        display_name: (user.name || 'Trader').slice(0, 120),
        avatar_url: (user.avatar_url || '').slice(0, 50000),
        is_premium: isPremium,
        total_xp: nextXp,
        spendable_points: nextPts,
        level: nextLevel,
        current_streak: ensured.collection?.current_streak ?? 1,
        longest_streak: ensured.collection?.longest_streak ?? 1,
        badge_count: combinedBadges.length,
        unlocked_badge_ids: combinedBadges,
        daily_xp: nextDailyXp,
        daily_date: clock.dhakaDate,
        daily_day: clock.dhakaDay,
        daily_reached_at_ms:
          safeXpDelta > 0
            ? clock.serverUtcMs
            : Number(lbData?.daily_reached_at_ms || clock.serverUtcMs),
        weekly_xp: curWeeklyXp + safeXpDelta,
        weekly_key: clock.weekKey,
        monthly_xp: curMonthlyXp + safeXpDelta,
        monthly_key: clock.monthKey,
        daily_wins_count: curEng.daily_wins_count,
        privacy_hide_activity: curEng.privacy_hide_activity,
        updated_at: serverTimestamp(),
      };

      if (lbSnap.exists()) {
        tx.update(lbRef, lbPayload);
      } else {
        tx.set(lbRef, lbPayload);
      }

      return {
        updatedEng: {
          ...curEng,
          total_xp: nextXp,
          spendable_points: nextPts,
          level: nextLevel,
          claimed_streak_milestones: Array.from(milestoneSet).sort((a, b) => a - b),
          unlocked_exclusive_badges: nextUnlockedExcl,
          exclusive_badge_dates: badgeDates,
          updated_at: new Date().toISOString(),
        },
        leveledUp: nextLevel > prevLevel,
        prevLevel,
        nextLevel,
      };
    });

    // Publish non-PII community feed events (hidden automatically if user enabled privacy)
    if (params.feedEvent && (safeXpDelta > 0 || params.unlockBadgeId)) {
      await this.publishCommunityFeedEvent({
        user,
        event_type: params.feedEvent.event_type,
        title: params.feedEvent.title,
        badge_id: params.feedEvent.badge_id,
        rarity: params.feedEvent.rarity,
        xp_delta: safeXpDelta,
        is_hidden: result.updatedEng.privacy_hide_activity,
      }).catch(() => {});
    }

    if (result.leveledUp) {
      await this.publishCommunityFeedEvent({
        user,
        event_type: 'LEVEL_UP',
        title: `Reached Trader Level ${result.nextLevel}`,
        rarity: result.nextLevel >= 10 ? 'diamond' : result.nextLevel >= 5 ? 'gold' : 'silver',
        xp_delta: 0,
        is_hidden: result.updatedEng.privacy_hide_activity,
      }).catch(() => {});
    }

    return result.updatedEng;
  },

  async syncAutomaticStreakMilestones(
    user: UserProfile,
    currentStreak: number
  ): Promise<{ engagement: EngagementProfile; newlyClaimedDays: number[] }> {
    const ensured = await this.ensureEngagementAndLeaderboard(user);
    let currentEng = ensured.engagement;
    const claimedSet = new Set(currentEng.claimed_streak_milestones);
    const newlyClaimedDays: number[] = [];

    for (const m of STREAK_MILESTONE_REWARDS) {
      if (currentStreak >= m.days && !claimedSet.has(m.days)) {
        currentEng = await this.awardEngagementDelta({
          user,
          xpDelta: m.xpReward,
          pointsDelta: m.pointsReward,
          unlockBadgeId: m.badgeId,
          streakMilestoneDay: m.days,
          feedEvent: {
            event_type: 'STREAK_MILESTONE',
            title: `Unlocked ${m.title} Streak Milestone`,
            badge_id: m.badgeId,
            rarity: m.rarity,
          },
        });
        claimedSet.add(m.days);
        newlyClaimedDays.push(m.days);
      }
    }

    return { engagement: currentEng, newlyClaimedDays };
  },

  async awardSignalActivityXp(user: UserProfile, xpAmount: number, sourceLabel: string): Promise<void> {
    if (!auth.currentUser || auth.currentUser.uid !== user.id) return;
    await this.awardEngagementDelta({
      user,
      xpDelta: Math.min(40, Math.max(5, xpAmount)),
      pointsDelta: Math.min(20, Math.max(5, Math.floor(xpAmount / 2))),
    }).catch((err) => console.warn(`XP sync notice (${sourceLabel}):`, err));
  },

  async getTodayMysteryClaim(userId: string, claimDate: string): Promise<MysteryClaimRecord | null> {
    try {
      const snap = await getDoc(doc(db, 'users', userId, 'mystery_claims', claimDate));
      if (!snap.exists()) return null;
      const d = snap.data() as Record<string, unknown>;
      return {
        id: String(d.id || claimDate),
        user_id: String(d.user_id || userId),
        claim_date: String(d.claim_date || claimDate),
        claim_day: Number(d.claim_day || 0),
        reward_type: (d.reward_type as MysteryClaimRecord['reward_type']) || 'XP',
        reward_label: String(d.reward_label || 'Mystery Reward'),
        rarity: (d.rarity as CollectibleRarity) || 'silver',
        xp_awarded: Number(d.xp_awarded || 0),
        points_awarded: Number(d.points_awarded || 0),
        badge_id: typeof d.badge_id === 'string' && d.badge_id ? d.badge_id : undefined,
        claim_token: String(d.claim_token || ''),
        claimed_at: toIsoString(d.claimed_at),
      };
    } catch {
      return null;
    }
  },

  async openDailyMysteryBox(user: UserProfile): Promise<MysteryClaimRecord> {
    if (!auth.currentUser || auth.currentUser.uid !== user.id) {
      throw new Error('Authentication required to claim the Daily Mystery Box.');
    }

    const ensured = await this.ensureEngagementAndLeaderboard(user);
    const clock = await this.getEngagementClock();

    // Pre-check existing Firestore daily claim to avoid redundant work
    const existingClaim = await this.getTodayMysteryClaim(user.id, clock.dhakaDate);
    if (existingClaim) {
      return existingClaim;
    }

    const idToken = await auth.currentUser.getIdToken();
    const res = await fetch('/api/engagement/mystery-roll', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        ownedExclusiveBadges: ensured.engagement.unlocked_exclusive_badges,
      }),
    });

    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      reward?: {
        claimDate: string;
        claimDay: number;
        rewardType: MysteryClaimRecord['reward_type'];
        rewardLabel: string;
        rarity: CollectibleRarity;
        xpAwarded: number;
        pointsAwarded: number;
        badgeId?: string;
        claimToken: string;
      };
    };

    if (!res.ok || !data?.ok || !data.reward) {
      throw new Error(data?.error || 'Backend declined Mystery Box claim.');
    }

    const r = data.reward;
    const claimRef = doc(db, 'users', user.id, 'mystery_claims', r.claimDate);
    const engRef = doc(db, 'users', user.id, 'engagement_state', 'profile');
    const lbRef = doc(db, 'leaderboard_profiles', user.id);
    const isPremium = Boolean(user.lifetime_premium) || user.membership_type === 'PREMIUM';

    const confirmedClaim = await runTransaction(db, async (tx) => {
      const claimSnap = await tx.get(claimRef);
      if (claimSnap.exists()) {
        const d = claimSnap.data() as Record<string, unknown>;
        return {
          id: String(d.id || r.claimDate),
          user_id: String(d.user_id || user.id),
          claim_date: String(d.claim_date || r.claimDate),
          claim_day: Number(d.claim_day || r.claimDay),
          reward_type: (d.reward_type as MysteryClaimRecord['reward_type']) || 'XP',
          reward_label: String(d.reward_label || r.rewardLabel),
          rarity: (d.rarity as CollectibleRarity) || r.rarity,
          xp_awarded: Number(d.xp_awarded || 0),
          points_awarded: Number(d.points_awarded || 0),
          badge_id: typeof d.badge_id === 'string' && d.badge_id ? d.badge_id : undefined,
          claim_token: String(d.claim_token || ''),
          claimed_at: toIsoString(d.claimed_at),
        } as MysteryClaimRecord;
      }

      const [engSnap, lbSnap] = await Promise.all([tx.get(engRef), tx.get(lbRef)]);
      const curEng = engSnap.exists()
        ? mapEngagementProfileDoc(engSnap.data() as Record<string, unknown>, user.id)
        : ensured.engagement;

      const claimPayload: Record<string, unknown> = {
        id: r.claimDate,
        user_id: user.id,
        claim_date: r.claimDate,
        claim_day: r.claimDay,
        reward_type: r.rewardType,
        reward_label: r.rewardLabel.slice(0, 120),
        rarity: r.rarity,
        xp_awarded: r.xpAwarded,
        points_awarded: r.pointsAwarded,
        claim_token: r.claimToken,
        claimed_at: serverTimestamp(),
      };
      if (r.badgeId) {
        claimPayload.badge_id = r.badgeId;
      }
      tx.set(claimRef, claimPayload);

      const nextXp = curEng.total_xp + r.xpAwarded;
      const nextPts = curEng.spendable_points + r.pointsAwarded;
      const nextLevel = getLevelInfoFromXp(nextXp).level;
      const badgeSet = new Set<ExclusiveBadgeId>(curEng.unlocked_exclusive_badges);
      const badgeDates: Partial<Record<ExclusiveBadgeId, string>> = {
        ...curEng.exclusive_badge_dates,
      };
      if (r.badgeId && VALID_EXCLUSIVE_BADGE_SET.has(r.badgeId as ExclusiveBadgeId)) {
        const bId = r.badgeId as ExclusiveBadgeId;
        if (!badgeSet.has(bId)) {
          badgeSet.add(bId);
          badgeDates[bId] = r.claimDate;
        }
      }

      const nextExcl = Array.from(badgeSet);
      const achIds = ensured.collection?.unlocked_achievement_ids ?? [];
      const combinedBadges = Array.from(new Set([...achIds, ...nextExcl])).slice(0, 28);

      tx.update(engRef, {
        total_xp: nextXp,
        spendable_points: nextPts,
        level: nextLevel,
        last_mystery_date: r.claimDate,
        last_mystery_day: r.claimDay,
        mystery_claims_count: curEng.mystery_claims_count + 1,
        unlocked_exclusive_badges: nextExcl,
        exclusive_badge_dates: badgeDates,
        updated_at: serverTimestamp(),
      });

      const lbData = lbSnap.exists() ? (lbSnap.data() as Record<string, unknown>) : null;
      const curDailyXp =
        Number(lbData?.daily_day || 0) === clock.dhakaDay ? Number(lbData?.daily_xp || 0) : 0;
      const curWeeklyXp =
        lbData?.weekly_key === clock.weekKey ? Number(lbData?.weekly_xp || 0) : 0;
      const curMonthlyXp =
        lbData?.monthly_key === clock.monthKey ? Number(lbData?.monthly_xp || 0) : 0;

      const lbPayload = {
        user_id: user.id,
        display_name: (user.name || 'Trader').slice(0, 120),
        avatar_url: (user.avatar_url || '').slice(0, 50000),
        is_premium: isPremium,
        total_xp: nextXp,
        spendable_points: nextPts,
        level: nextLevel,
        current_streak: ensured.collection?.current_streak ?? 1,
        longest_streak: ensured.collection?.longest_streak ?? 1,
        badge_count: combinedBadges.length,
        unlocked_badge_ids: combinedBadges,
        daily_xp: Math.min(5000, curDailyXp + r.xpAwarded),
        daily_date: clock.dhakaDate,
        daily_day: clock.dhakaDay,
        daily_reached_at_ms: clock.serverUtcMs,
        weekly_xp: curWeeklyXp + r.xpAwarded,
        weekly_key: clock.weekKey,
        monthly_xp: curMonthlyXp + r.xpAwarded,
        monthly_key: clock.monthKey,
        daily_wins_count: curEng.daily_wins_count,
        privacy_hide_activity: curEng.privacy_hide_activity,
        updated_at: serverTimestamp(),
      };
      if (lbSnap.exists()) {
        tx.update(lbRef, lbPayload);
      } else {
        tx.set(lbRef, lbPayload);
      }

      return {
        id: r.claimDate,
        user_id: user.id,
        claim_date: r.claimDate,
        claim_day: r.claimDay,
        reward_type: r.rewardType,
        reward_label: r.rewardLabel,
        rarity: r.rarity,
        xp_awarded: r.xpAwarded,
        points_awarded: r.pointsAwarded,
        badge_id: r.badgeId,
        claim_token: r.claimToken,
        claimed_at: new Date().toISOString(),
      } as MysteryClaimRecord;
    });

    await this.publishCommunityFeedEvent({
      user,
      event_type: confirmedClaim.badge_id ? 'BADGE_UNLOCK' : 'MYSTERY_REWARD',
      title: `Mystery Chest: ${confirmedClaim.reward_label}`,
      badge_id: confirmedClaim.badge_id,
      rarity: confirmedClaim.rarity,
      xp_delta: confirmedClaim.xp_awarded,
      is_hidden: ensured.engagement.privacy_hide_activity,
    }).catch(() => {});

    return confirmedClaim;
  },

  async publishCommunityFeedEvent(params: {
    user: UserProfile;
    event_type: CommunityFeedEventType;
    title: string;
    badge_id?: string;
    rarity?: CollectibleRarity;
    xp_delta: number;
    is_hidden: boolean;
  }): Promise<void> {
    if (!auth.currentUser || auth.currentUser.uid !== params.user.id) return;
    const eventId = `feed_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const payload: Record<string, unknown> = {
      id: eventId,
      user_id: params.user.id,
      display_name: (params.user.name || 'Trader').slice(0, 120),
      avatar_url: (params.user.avatar_url || '').slice(0, 50000),
      event_type: params.event_type,
      title: params.title.trim().slice(0, 140),
      xp_delta: Math.min(500, Math.max(0, Math.floor(params.xp_delta))),
      is_hidden: Boolean(params.is_hidden),
      created_at: serverTimestamp(),
    };
    if (params.badge_id) payload.badge_id = params.badge_id.slice(0, 64);
    if (params.rarity) payload.rarity = params.rarity;
    await setDoc(doc(db, 'community_feed', eventId), payload);
  },

  async getCommunityFeedEvents(userId: string, limitCount = 50): Promise<CommunityFeedEvent[]> {
    const basePath = 'community_feed';
    try {
      let pubDocs;
      try {
        const publicQuery = query(
          collection(db, 'community_feed'),
          where('is_hidden', '==', false),
          orderBy('created_at', 'desc'),
          limit(limitCount)
        );
        pubDocs = (await getDocs(publicQuery)).docs;
      } catch {
        const fallbackPubQuery = query(
          collection(db, 'community_feed'),
          where('is_hidden', '==', false),
          limit(100)
        );
        pubDocs = (await getDocs(fallbackPubQuery)).docs;
      }

      let ownDocs: typeof pubDocs = [];
      try {
        const ownQuery = query(
          collection(db, 'community_feed'),
          where('user_id', '==', userId),
          orderBy('created_at', 'desc'),
          limit(25)
        );
        ownDocs = (await getDocs(ownQuery)).docs;
      } catch {
        try {
          const fallbackOwnQuery = query(
            collection(db, 'community_feed'),
            where('user_id', '==', userId),
            limit(40)
          );
          ownDocs = (await getDocs(fallbackOwnQuery)).docs;
        } catch {
          ownDocs = [];
        }
      }

      const merged = new Map<string, CommunityFeedEvent>();
      for (const d of pubDocs) {
        const mapped = mapCommunityFeedDoc(d.data() as Record<string, unknown>, d.id);
        merged.set(mapped.id, mapped);
      }
      for (const d of ownDocs) {
        const mapped = mapCommunityFeedDoc(d.data() as Record<string, unknown>, d.id);
        merged.set(mapped.id, mapped);
      }

      return Array.from(merged.values())
        .filter((ev) => !ev.is_hidden || ev.user_id === userId)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, limitCount);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, basePath);
    }
  },

  async toggleFeedPrivacy(userId: string, hideActivity: boolean): Promise<void> {
    const engRef = doc(db, 'users', userId, 'engagement_state', 'profile');
    const lbRef = doc(db, 'leaderboard_profiles', userId);
    const hide = Boolean(hideActivity);

    await updateDoc(engRef, {
      privacy_hide_activity: hide,
      updated_at: serverTimestamp(),
    });

    await updateDoc(lbRef, {
      privacy_hide_activity: hide,
      updated_at: serverTimestamp(),
    }).catch(() => {});

    // Synchronize visibility across existing feed items owned by user
    try {
      const q = query(collection(db, 'community_feed'), where('user_id', '==', userId), limit(100));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => {
          batch.update(d.ref, { is_hidden: hide });
        });
        await batch.commit();
      }
    } catch {
      // Non-fatal if index missing
    }
  },

  async getLeaderboardSnapshot(category: LeaderboardCategory): Promise<{
    entries: LeaderboardProfile[];
    clock: EngagementClock;
  }> {
    const path = 'leaderboard_profiles';
    try {
      const clock = await this.getEngagementClock();
      const snap = await getDocs(query(collection(db, 'leaderboard_profiles'), limit(150)));
      const all = snap.docs.map((d) =>
        mapLeaderboardProfileDoc(d.data() as Record<string, unknown>, d.id)
      );

      let filtered = all;
      if (category === 'daily') {
        filtered = all.filter((e) => e.daily_date === clock.dhakaDate && e.daily_xp > 0);
      } else if (category === 'weekly') {
        filtered = all.filter((e) => e.weekly_key === clock.weekKey && e.weekly_xp > 0);
      } else if (category === 'monthly') {
        filtered = all.filter((e) => e.monthly_key === clock.monthKey && e.monthly_xp > 0);
      }

      const sorted = [...filtered].sort((a, b) => {
        const scoreA =
          category === 'daily'
            ? a.daily_xp
            : category === 'weekly'
              ? a.weekly_xp
              : category === 'monthly'
                ? a.monthly_xp
                : a.total_xp;
        const scoreB =
          category === 'daily'
            ? b.daily_xp
            : category === 'weekly'
              ? b.weekly_xp
              : category === 'monthly'
                ? b.monthly_xp
                : b.total_xp;

        if (scoreB !== scoreA) return scoreB - scoreA;
        if (category === 'daily' && a.daily_reached_at_ms !== b.daily_reached_at_ms) {
          return a.daily_reached_at_ms - b.daily_reached_at_ms;
        }
        if (b.longest_streak !== a.longest_streak) return b.longest_streak - a.longest_streak;
        return a.user_id.localeCompare(b.user_id);
      });

      return { entries: sorted, clock };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async getDailyWinnersArchive(limitCount = 14): Promise<DailyWinnerRecord[]> {
    try {
      const snap = await getDocs(query(collection(db, 'daily_winners'), limit(50)));
      return snap.docs
        .map((d) => mapDailyWinnerDoc(d.data() as Record<string, unknown>, d.id))
        .sort((a, b) => b.cycle_day - a.cycle_day)
        .slice(0, limitCount);
    } catch {
      return [];
    }
  },

  async settlePreviousDailyWinnerIfNeeded(user: UserProfile): Promise<{
    previousWinner: DailyWinnerRecord | null;
    justClaimedReward: boolean;
  }> {
    if (!auth.currentUser) {
      return { previousWinner: null, justClaimedReward: false };
    }
    const clock = await this.getEngagementClock();
    const prevCycleDate = clock.previousDhakaDate;
    const prevWinnerRef = doc(db, 'daily_winners', prevCycleDate);

    let winnerRecord: DailyWinnerRecord | null = null;
    const existingSnap = await getDoc(prevWinnerRef);

    if (existingSnap.exists()) {
      winnerRecord = mapDailyWinnerDoc(
        existingSnap.data() as Record<string, unknown>,
        prevCycleDate
      );
    } else {
      // Load real candidates from leaderboard_profiles matching previousDhakaDate
      const [lbSnap, adminSettings] = await Promise.all([
        getDocs(query(collection(db, 'leaderboard_profiles'), limit(150))),
        this.getEngagementAdminSettings(),
      ]);

      const candidates = lbSnap.docs
        .map((d) => mapLeaderboardProfileDoc(d.data() as Record<string, unknown>, d.id))
        .filter((e) => e.daily_date === prevCycleDate && e.daily_xp > 0);

      if (candidates.length > 0) {
        const idToken = await auth.currentUser.getIdToken();
        const res = await fetch('/api/engagement/settle-daily-winner', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            entries: candidates,
            winnerBonusSignals: adminSettings.winner_bonus_signals,
            winnerXpBonus: adminSettings.winner_xp_bonus,
            winnerRewardMode: adminSettings.winner_reward_mode,
            winnerSpecialReward: adminSettings.winner_special_reward,
          }),
        });
        const data = await res.json();
        if (res.ok && data?.ok && data.winner) {
          const w = data.winner;
          await runTransaction(db, async (tx) => {
            const check = await tx.get(prevWinnerRef);
            if (check.exists()) {
              winnerRecord = mapDailyWinnerDoc(
                check.data() as Record<string, unknown>,
                prevCycleDate
              );
              return;
            }
            tx.set(prevWinnerRef, {
              cycle_date: w.cycle_date,
              cycle_day: w.cycle_day,
              winner_user_id: w.winner_user_id,
              winner_name: w.winner_name,
              winner_avatar: w.winner_avatar || '',
              winning_xp: w.winning_xp,
              reward_mode: w.reward_mode,
              reward_signals: w.reward_signals,
              reward_xp: w.reward_xp,
              reward_label: w.reward_label,
              tie_breaker_note: w.tie_breaker_note,
              reward_claimed: false,
              finalized_at: serverTimestamp(),
            });
            winnerRecord = {
              ...w,
              reward_claimed: false,
              finalized_at: new Date().toISOString(),
            };
          });
        }
      }
    }

    // Automatically deliver bonus signals + #1 crown badge if current user is the winner & unclaimed
    let justClaimedReward = false;
    if (winnerRecord && winnerRecord.winner_user_id === user.id && !winnerRecord.reward_claimed) {
      await this.ensureEngagementAndLeaderboard(user);
      const engRef = doc(db, 'users', user.id, 'engagement_state', 'profile');
      const lbRef = doc(db, 'leaderboard_profiles', user.id);

      await runTransaction(db, async (tx) => {
        const wSnap = await tx.get(prevWinnerRef);
        if (!wSnap.exists() || wSnap.data()?.reward_claimed === true) return;
        const wData = mapDailyWinnerDoc(wSnap.data() as Record<string, unknown>, prevCycleDate);
        if (wData.winner_user_id !== user.id) return;

        const [engSnap, lbSnap] = await Promise.all([tx.get(engRef), tx.get(lbRef)]);
        if (!engSnap.exists()) return;
        const curEng = mapEngagementProfileDoc(
          engSnap.data() as Record<string, unknown>,
          user.id
        );

        const nextXp = curEng.total_xp + Math.min(450, wData.reward_xp);
        const nextPts = curEng.spendable_points + Math.min(200, Math.floor(wData.reward_xp / 2));
        const nextLevel = getLevelInfoFromXp(nextXp).level;
        const nextBonusAvail = Math.min(50, curEng.bonus_signals_available + wData.reward_signals);
        const addedBonus = Math.max(0, nextBonusAvail - curEng.bonus_signals_available);

        const badgeSet = new Set<ExclusiveBadgeId>(curEng.unlocked_exclusive_badges);
        badgeSet.add('lb_daily_champion');
        const badgeDates: Partial<Record<ExclusiveBadgeId, string>> = {
          ...curEng.exclusive_badge_dates,
          lb_daily_champion:
            curEng.exclusive_badge_dates.lb_daily_champion || wData.cycle_date,
        };

        tx.update(prevWinnerRef, { reward_claimed: true });
        tx.update(engRef, {
          total_xp: nextXp,
          spendable_points: nextPts,
          level: nextLevel,
          bonus_signals_available: nextBonusAvail,
          bonus_signals_earned_total: curEng.bonus_signals_earned_total + addedBonus,
          daily_wins_count: curEng.daily_wins_count + 1,
          unlocked_exclusive_badges: Array.from(badgeSet),
          exclusive_badge_dates: badgeDates,
          updated_at: serverTimestamp(),
        });

        if (lbSnap.exists()) {
          const lbCur = mapLeaderboardProfileDoc(lbSnap.data() as Record<string, unknown>, user.id);
          const mergedIds = Array.from(new Set([...lbCur.unlocked_badge_ids, 'lb_daily_champion'])).slice(0, 28);
          const isCurDaily = lbCur.daily_day === clock.dhakaDay;
          const isCurWeek = lbCur.weekly_key === clock.weekKey;
          const isCurMonth = lbCur.monthly_key === clock.monthKey;
          tx.update(lbRef, {
            total_xp: nextXp,
            spendable_points: nextPts,
            level: nextLevel,
            badge_count: mergedIds.length,
            unlocked_badge_ids: mergedIds,
            daily_xp: (isCurDaily ? lbCur.daily_xp : 0) + Math.min(450, wData.reward_xp),
            daily_date: clock.dhakaDate,
            daily_day: clock.dhakaDay,
            daily_reached_at_ms: clock.serverUtcMs,
            weekly_xp: (isCurWeek ? lbCur.weekly_xp : 0) + Math.min(450, wData.reward_xp),
            weekly_key: clock.weekKey,
            monthly_xp: (isCurMonth ? lbCur.monthly_xp : 0) + Math.min(450, wData.reward_xp),
            monthly_key: clock.monthKey,
            daily_wins_count: curEng.daily_wins_count + 1,
            updated_at: serverTimestamp(),
          });
        }
        justClaimedReward = true;
        winnerRecord = { ...wData, reward_claimed: true };
      });

      if (justClaimedReward && winnerRecord) {
        const engNow = await this.getEngagementProfile(user.id);
        await this.publishCommunityFeedEvent({
          user,
          event_type: 'LEADERBOARD_WIN',
          title: `Won Daily #1 (${winnerRecord.cycle_date}) · ${winnerRecord.reward_label}`,
          badge_id: 'lb_daily_champion',
          rarity: 'legendary',
          xp_delta: winnerRecord.reward_xp,
          is_hidden: engNow?.privacy_hide_activity ?? false,
        }).catch(() => {});
      }
    }

    return { previousWinner: winnerRecord, justClaimedReward };
  },
};

const VALID_ACHIEVEMENT_SET = new Set<AchievementId>([
  'free_first_signal',
  'free_signal_explorer',
  'free_otc_specialist',
  'free_accuracy_hunter',
  'free_market_analyst',
  'free_dedicated_trader',
  'prem_lifetime_sovereign',
  'prem_multi_market',
  'prem_future_architect',
  'prem_precision_streak',
  'prem_elite_strategist',
  'prem_apex_legend',
]);

export function mapCollectionStateDoc(
  data: Record<string, unknown>,
  userId: string
): AccountCollectionState {
  const rawIds = Array.isArray(data.unlocked_achievement_ids)
    ? data.unlocked_achievement_ids
    : [];
  const unlockedIds = rawIds.filter(
    (id): id is AchievementId => typeof id === 'string' && VALID_ACHIEVEMENT_SET.has(id as AchievementId)
  );

  const rawDates =
    data.achievement_unlock_dates && typeof data.achievement_unlock_dates === 'object'
      ? (data.achievement_unlock_dates as Record<string, unknown>)
      : {};
  const unlockDates: Partial<Record<AchievementId, string>> = {};
  for (const [k, v] of Object.entries(rawDates)) {
    if (VALID_ACHIEVEMENT_SET.has(k as AchievementId) && typeof v === 'string') {
      unlockDates[k as AchievementId] = v;
    }
  }

  return {
    user_id: String(data.user_id || userId),
    collection_enabled: Boolean(data.collection_enabled),
    current_streak: Math.max(1, Number(data.current_streak || 1)),
    longest_streak: Math.max(1, Number(data.longest_streak || 1)),
    total_login_days: Math.max(1, Number(data.total_login_days || 1)),
    streak_points: Math.max(0, Number(data.streak_points || 0)),
    last_login_date: String(data.last_login_date || getDhakaDate()),
    last_login_day: Number(data.last_login_day || 0),
    last_login_at: toIsoString(data.last_login_at),
    unlocked_achievement_ids: unlockedIds,
    achievement_unlock_dates: unlockDates,
    updated_at: toIsoString(data.updated_at),
  };
}

const VALID_EXCLUSIVE_BADGE_SET = new Set<ExclusiveBadgeId>([
  'streak_3_ember',
  'streak_7_flame',
  'streak_14_nova',
  'streak_30_titan',
  'streak_60_immortal',
  'streak_100_eternal',
  'mbox_lucky_clover',
  'mbox_astral_vault',
  'mbox_prism_core',
  'mbox_celestial_key',
  'mbox_void_emblem',
  'lb_daily_champion',
]);

export function mapEngagementProfileDoc(
  data: Record<string, unknown>,
  userId: string
): EngagementProfile {
  const rawBadges = Array.isArray(data.unlocked_exclusive_badges)
    ? data.unlocked_exclusive_badges
    : [];
  const unlockedBadges = rawBadges.filter(
    (b): b is ExclusiveBadgeId =>
      typeof b === 'string' && VALID_EXCLUSIVE_BADGE_SET.has(b as ExclusiveBadgeId)
  );
  const rawBadgeDates =
    data.exclusive_badge_dates && typeof data.exclusive_badge_dates === 'object'
      ? (data.exclusive_badge_dates as Record<string, unknown>)
      : {};
  const badgeDates: Partial<Record<ExclusiveBadgeId, string>> = {};
  for (const [k, v] of Object.entries(rawBadgeDates)) {
    if (VALID_EXCLUSIVE_BADGE_SET.has(k as ExclusiveBadgeId) && typeof v === 'string') {
      badgeDates[k as ExclusiveBadgeId] = v;
    }
  }
  const rawMilestones = Array.isArray(data.claimed_streak_milestones)
    ? data.claimed_streak_milestones.filter((m): m is number => typeof m === 'number' && Number.isFinite(m))
    : [];

  return {
    user_id: String(data.user_id || userId),
    total_xp: Math.max(0, Number(data.total_xp || 0)),
    spendable_points: Math.max(0, Number(data.spendable_points || 0)),
    level: Math.max(1, Number(data.level || 1)),
    bonus_signals_available: Math.max(0, Number(data.bonus_signals_available || 0)),
    bonus_signals_earned_total: Math.max(0, Number(data.bonus_signals_earned_total || 0)),
    bonus_signals_used_total: Math.max(0, Number(data.bonus_signals_used_total || 0)),
    last_mystery_date: String(data.last_mystery_date || ''),
    last_mystery_day: Math.max(0, Number(data.last_mystery_day || 0)),
    mystery_claims_count: Math.max(0, Number(data.mystery_claims_count || 0)),
    claimed_streak_milestones: rawMilestones,
    unlocked_exclusive_badges: unlockedBadges,
    exclusive_badge_dates: badgeDates,
    privacy_hide_activity: Boolean(data.privacy_hide_activity),
    daily_wins_count: Math.max(0, Number(data.daily_wins_count || 0)),
    updated_at: toIsoString(data.updated_at),
  };
}

function mapLeaderboardProfileDoc(
  data: Record<string, unknown>,
  userId: string
): LeaderboardProfile {
  return {
    user_id: String(data.user_id || userId),
    display_name: String(data.display_name || 'Trader'),
    avatar_url: typeof data.avatar_url === 'string' ? data.avatar_url : '',
    is_premium: Boolean(data.is_premium),
    total_xp: Math.max(0, Number(data.total_xp || 0)),
    spendable_points: Math.max(0, Number(data.spendable_points || 0)),
    level: Math.max(1, Number(data.level || 1)),
    current_streak: Math.max(0, Number(data.current_streak || 0)),
    longest_streak: Math.max(0, Number(data.longest_streak || 0)),
    badge_count: Math.max(0, Number(data.badge_count || 0)),
    unlocked_badge_ids: Array.isArray(data.unlocked_badge_ids)
      ? data.unlocked_badge_ids.filter((x): x is string => typeof x === 'string')
      : [],
    daily_xp: Math.max(0, Number(data.daily_xp || 0)),
    daily_date: String(data.daily_date || ''),
    daily_day: Number(data.daily_day || 0),
    daily_reached_at_ms: Number(data.daily_reached_at_ms || 0),
    weekly_xp: Math.max(0, Number(data.weekly_xp || 0)),
    weekly_key: String(data.weekly_key || ''),
    monthly_xp: Math.max(0, Number(data.monthly_xp || 0)),
    monthly_key: String(data.monthly_key || ''),
    daily_wins_count: Math.max(0, Number(data.daily_wins_count || 0)),
    privacy_hide_activity: Boolean(data.privacy_hide_activity),
    updated_at: toIsoString(data.updated_at),
  };
}

function mapDailyWinnerDoc(
  data: Record<string, unknown>,
  cycleDate: string
): DailyWinnerRecord {
  return {
    cycle_date: String(data.cycle_date || cycleDate),
    cycle_day: Number(data.cycle_day || 0),
    winner_user_id: String(data.winner_user_id || ''),
    winner_name: String(data.winner_name || 'Champion'),
    winner_avatar: typeof data.winner_avatar === 'string' ? data.winner_avatar : '',
    winning_xp: Math.max(0, Number(data.winning_xp || 0)),
    reward_mode: data.reward_mode === 'SPECIAL_REWARD' ? 'SPECIAL_REWARD' : 'BONUS_SIGNALS',
    reward_signals: Math.max(0, Number(data.reward_signals || 0)),
    reward_xp: Math.max(0, Number(data.reward_xp || 0)),
    reward_label: String(data.reward_label || '+4 Extra Bonus Signals'),
    tie_breaker_note: String(data.tie_breaker_note || ''),
    reward_claimed: Boolean(data.reward_claimed),
    finalized_at: toIsoString(data.finalized_at),
  };
}

function mapCommunityFeedDoc(
  data: Record<string, unknown>,
  id: string
): CommunityFeedEvent {
  return {
    id: String(data.id || id),
    user_id: String(data.user_id || ''),
    display_name: String(data.display_name || 'Trader'),
    avatar_url: typeof data.avatar_url === 'string' ? data.avatar_url : '',
    event_type: (data.event_type as CommunityFeedEventType) || 'BADGE_UNLOCK',
    title: String(data.title || ''),
    badge_id: typeof data.badge_id === 'string' && data.badge_id ? data.badge_id : undefined,
    rarity: typeof data.rarity === 'string' ? (data.rarity as CollectibleRarity) : undefined,
    xp_delta: Math.max(0, Number(data.xp_delta || 0)),
    is_hidden: Boolean(data.is_hidden),
    created_at: toIsoString(data.created_at),
  };
}
