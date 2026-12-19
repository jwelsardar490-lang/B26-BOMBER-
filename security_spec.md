# B26 BOMBER — Security Specification & Invariants

## 1. Data Invariants
1. **User Identity Integrity**: A `/users/{userId}` document can only be created by `request.auth.uid == userId` matching `request.auth.token.email`, and must initialize with `membership_type == 'FREE'` and `lifetime_premium == false`. Admin privileges strictly require `email_verified == true`.
2. **No Self-Promotion**: Users cannot modify `membership_type`, `lifetime_premium`, `id`, `email`, or `created_at` on their own profile; owner profile updates are strictly limited to `name`, `avatar_url`, and valid `theme_preference` (`'default' | 'light' | 'dark'`).
3. **Free Daily Signal Limit (Asia/Dhaka)**: `/users/{userId}/daily_usage/{usageDate}` strictly enforces `0 <= signal_count <= 4`, monotonic increments (`incoming().signal_count == existing().signal_count + 1`), and cannot be reset or decremented by the client.
4. **Payment Request Authenticity**: A `/payment_requests/{requestId}` document must be created with `user_id == request.auth.uid`, `status == 'PENDING'`, and `created_at == request.time`. Users cannot approve/reject their own payment requests.
5. **Terminal State Locking on Payments**: Once a payment request transitions from `PENDING` to `APPROVED` or `REJECTED` (only by an authorized admin), it is immutable.
6. **Permanent Lifetime Entitlement**: `/subscriptions/{userId}` can only be created by an authorized admin alongside an `APPROVED` payment request, and cannot be updated or deleted by anyone.
7. **PII Isolation**: User profiles, daily usage, and payment requests (including screenshots) are readable only by their owner or an authorized admin. Public collections (`/leaderboard_profiles`, `/daily_winners`, `/community_feed`) never store emails, passwords, payment data, or private trading signal histories.
8. **Signal History Ownership & Terminal State Locking**: `/users/{userId}/signal_history/{recordId}` can only be read, created, updated, or deleted by the authenticated owner (`request.auth.uid == userId`). Once `result` moves from `'PENDING'` to `'WIN' | 'LOSS' | 'MTG'`, the outcome is locked against silent modification (owner can only delete it).
9. **Digital Collection & Login Streak Server-Time Integrity**: `/users/{userId}/collection_state/profile` is strictly isolated to `request.auth.uid == userId`. Daily login check-ins require `last_login_at == request.time`, `last_login_day == int((request.time.toMillis() + 21600000) / 86400000)` (Asia/Dhaka UTC+6), strictly increasing `last_login_day > existing().last_login_day`, consecutive-only `current_streak` increment, `+1` monotonic `total_login_days` and `streak_points`, and Premium achievement unlock IDs require verified `lifetime_premium == true` on `/users/{userId}`.
10. **Daily Mystery Box Single-Claim Lock**: `/users/{userId}/mystery_claims/{claimDate}` is keyed by the Asia/Dhaka date, requires `claim_day == serverDhakaDay()`, `claimed_at == request.time`, capped reward deltas, and cannot be updated or deleted (`allow update, delete: if false`).
11. **Daily Leaderboard Cycle Finalization & Bonus Signal Isolation**: `/daily_winners/{cycleDate}` only allows settlement for completed UTC+6 cycles (`cycle_day < serverDhakaDay()`), cannot be overwritten or deleted, and `bonus_signals_available` on `/users/{userId}/engagement_state/profile` is stored strictly separately from `/users/{userId}/daily_usage/{usageDate}` so bonus rewards never overwrite normal free daily allowance.
12. **Community Feed Privacy Enforcement**: `/community_feed/{eventId}` list queries require `is_hidden == false` (or owner ownership), and owners can toggle `is_hidden` on their own events at any time without leaking hidden events.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Self-Assigned Lifetime Premium on Signup**: `POST /users/{uid}` with `lifetime_premium: true, membership_type: 'PREMIUM'`.
2. **Self-Promotion via Profile Update**: `PATCH /users/{uid}` changing `membership_type` to `'PREMIUM'` or `lifetime_premium` to `true`.
3. **Shadow Field Injection on Profile**: `POST /users/{uid}` adding `isAdmin: true`.
4. **Cross-User PII Read**: `GET /users/{otherUid}` as non-admin user.
5. **Collection Scrape on Users**: `LIST /users` as non-admin user.
6. **Daily Usage Reset Attack**: `PATCH /users/{uid}/daily_usage/{date}` setting `signal_count: 0` when `existing().signal_count == 4`.
7. **Daily Limit Bypass (>4)**: `PATCH /users/{uid}/daily_usage/{date}` setting `signal_count: 5`.
8. **Auto-Approved Payment Request**: `POST /payment_requests/{id}` with `status: 'APPROVED'`.
9. **User Approving Own Payment**: `PATCH /payment_requests/{id}` setting `status: 'APPROVED'` as non-admin.
10. **Cross-User Payment Screenshot Read**: `GET /payment_requests/{otherReqId}` as non-admin user.
11. **Re-Approving Terminal Payment**: `PATCH /payment_requests/{id}` when `existing().status == 'APPROVED'`.
12. **Client-Forged Subscription**: `POST /subscriptions/{uid}` as non-admin user, or `DELETE /subscriptions/{uid}` as anyone.
13. **Cross-User Signal History Access**: `LIST` or `DELETE /users/{otherUid}/signal_history/{recordId}` by another user.
14. **Mutating Settled Signal Outcome**: `PATCH /users/{uid}/signal_history/{recordId}` changing `result` when `existing().result == 'LOSS'`.
15. **Invalid Theme Preference Injection**: `PATCH /users/{uid}` setting `theme_preference: 'custom_script'` or updating `theme_preference` on another user's document.
16. **Forged Login Streak Day / Points Farming**: `PATCH /users/{uid}/collection_state/profile` repeating a login check-in on the same Dhaka day (`last_login_day == existing().last_login_day`) or jumping `current_streak` / `streak_points` by `+10`.
17. **Free User Unlocking Premium Achievement**: `PATCH /users/{uid}/collection_state/profile` adding `'prem_lifetime_sovereign'` when `/users/{uid}.lifetime_premium == false`.
18. **Duplicate Mystery Box Claim**: `POST` or `PATCH /users/{uid}/mystery_claims/{today}` after already claiming today's box, or claiming with `claim_day != serverDhakaDay()`.
19. **Self-Modified Rank / Arbitrary XP Jump**: `PATCH /leaderboard_profiles/{uid}` jumping `daily_xp` or `total_xp` by `+5000` in one write or writing to another user's `/leaderboard_profiles/{otherUid}`.
20. **Premature Daily Winner Settlement**: `POST /daily_winners/{today}` with `cycle_day >= serverDhakaDay()`.
21. **Non-Admin Modifying Engagement Winner Rewards**: `PATCH /admin_config/engagement_settings` as a standard user.
