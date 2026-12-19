import React, { useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { UserAvatar, PRESET_AVATARS } from '../components/UserAvatar';
import { UserProfile, DailyUsage, PaymentRequest } from '../types';
import { dbService } from '../services/dbService';
import { usePageLoadingEffect } from '../context/LoadingContext';
import { usePlatform } from '../context/PlatformContext';
import { GOLDVEST_LOGO_SRC } from '../components/Logo';
import {
  User,
  Activity,
  LogOut,
  Crown,
  CheckCircle2,
  Clock,
  XCircle,
  Pencil,
  Upload,
  X,
  Check,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';

interface ProfileProps {
  user: UserProfile;
  onLogout: () => void;
  onProfileUpdated: (updated: UserProfile) => void;
  setCurrentTab: (tab: string) => void;
}

async function compressAvatarToDataUrl(file: File): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Only PNG, JPG, or WEBP avatar images are supported.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Avatar image must be 5MB or smaller.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image processor unavailable.'));
          return;
        }

        // Center-crop square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        let quality = 0.8;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 42000 && quality > 0.35) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > 48000) {
          reject(new Error('Image is still too large after compression. Choose a simpler photo.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const Profile: React.FC<ProfileProps> = ({
  user,
  onLogout,
  onProfileUpdated,
  setCurrentTab,
}) => {
  const { isGoldvest } = usePlatform();
  const [dailyUsage, setDailyUsage] = useState<DailyUsage | null>(null);
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(user.name);
  const [draftAvatar, setDraftAvatar] = useState(user.avatar_url || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setDraftName(user.name);
    setDraftAvatar(user.avatar_url || '');
  }, [user.name, user.avatar_url]);

  useEffect(() => {
    let active = true;
    Promise.all([
      dbService.getDailyUsage(user.id),
      dbService.getUserPaymentRequests(user.id),
    ])
      .then(([usage, reqs]) => {
        if (!active) return;
        setDailyUsage(usage);
        setRequests(reqs);
      })
      .catch((err) => console.error('Profile fetch error:', err))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user.id]);

  usePageLoadingEffect('profile', loading, 'Preparing Trading Dashboard...');

  const isLifetime = user.lifetime_premium || user.membership_type === 'PREMIUM';
  const signalsUsed = dailyUsage?.signal_count ?? 0;

  const handleOpenEdit = () => {
    setDraftName(user.name);
    setDraftAvatar(user.avatar_url || '');
    setProfileNotice(null);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setDraftName(user.name);
    setDraftAvatar(user.avatar_url || '');
    setIsEditing(false);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileNotice(null);
    try {
      const compressed = await compressAvatarToDataUrl(file);
      setDraftAvatar(compressed);
    } catch (err) {
      setProfileNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to process avatar image.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftName.trim();
    if (!cleaned) {
      setProfileNotice({ type: 'error', text: 'Please enter a display name.' });
      return;
    }

    setSavingProfile(true);
    setProfileNotice(null);
    try {
      const updated = await dbService.updateOwnProfile(user.id, {
        name: cleaned,
        avatar_url: draftAvatar,
      });
      onProfileUpdated(updated);
      setIsEditing(false);
      setProfileNotice({ type: 'success', text: 'Profile name and avatar saved.' });
    } catch (err) {
      setProfileNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save profile changes.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="max-w-lg md:max-w-4xl mx-auto px-4 pt-4 pb-28 md:pb-12 space-y-5 animate-page-enter">
      {/* Profile Header */}
      <section className="surface-card-highlight rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <UserAvatar name={user.name} avatarUrl={user.avatar_url} size="lg" />

          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              {isGoldvest && (
                <span className="inline-flex items-center gap-1.5 pr-2 py-0.5 rounded-full">
                  <img
                    src={GOLDVEST_LOGO_SRC}
                    alt="B26 GOLDVEST"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="w-5 h-5 object-contain shrink-0 pointer-events-none"
                  />
                  <span className="font-display text-[11px] font-extrabold tracking-wider uppercase text-[#8C6B32]">
                    GOLDVEST
                  </span>
                </span>
              )}
              <span className="text-xs font-semibold text-[#C084FC]">
                {isLifetime ? 'Lifetime Premium' : 'Free Plan'}
              </span>
            </div>
            <h1 className="font-display text-xl font-extrabold text-[#F8F7FC] truncate text-3d">
              {user.name}
            </h1>
            <p className="text-xs text-[#B7AEDB] truncate">{user.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="dark"
            size="md"
            onClick={isEditing ? handleCancelEdit : handleOpenEdit}
          >
            {isEditing ? (
              <>
                <X className="w-4 h-4" />
                Cancel
              </>
            ) : (
              <>
                <Pencil className="w-4 h-4" />
                Edit Profile
              </>
            )}
          </Button>
          <Button variant="danger" size="md" onClick={onLogout}>
            <LogOut className="w-4 h-4" />
            Sign Out
          </Button>
        </div>
      </section>

      {profileNotice && (
        <div
          className={`p-4 rounded-2xl border text-xs flex items-center gap-2.5 animate-page-enter ${
            profileNotice.type === 'success'
              ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-200'
              : 'bg-red-500/12 border-red-400/30 text-red-200'
          }`}
        >
          {profileNotice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span>{profileNotice.text}</span>
        </div>
      )}

      {/* Editable Profile Identity Panel */}
      {isEditing && (
        <section className="surface-card-highlight rounded-3xl p-5 sm:p-6 space-y-5 animate-page-enter">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-purple-200/15">
            <div className="flex items-center gap-2">
              <Pencil className="w-4 h-4 text-[#C084FC]" />
              <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
                Edit Profile Identity
              </h2>
            </div>
            <span className="text-[11px] text-[#B7AEDB]">Live preview</span>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-5">
            {/* Live Preview + Upload Action */}
            <div className="surface-inset rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <UserAvatar
                  name={draftName.trim() || user.name}
                  avatarUrl={draftAvatar}
                  size="xl"
                />
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-[#F8F7FC] truncate">
                    {draftName.trim() || user.name}
                  </div>
                  <div className="text-xs text-[#B7AEDB] truncate">{user.email}</div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label className="morph-btn morph-secondary pl-3.5 pr-1.5 py-1.5 min-h-[40px] rounded-full text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
                  <span className="morph-btn-label inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-[#E879F9]" />
                    <span>Upload Photo</span>
                  </span>
                  <span className="morph-orb w-6 h-6" aria-hidden="true">
                    <ArrowRight className="morph-arrow w-3 h-3 text-white" />
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleAvatarUpload}
                    className="sr-only"
                  />
                </label>
                {draftAvatar && (
                  <button
                    type="button"
                    onClick={() => setDraftAvatar('')}
                    className="morph-btn morph-secondary px-3.5 py-2 min-h-[40px] rounded-full text-xs font-semibold text-[#E9D5FF] cursor-pointer"
                  >
                    <span className="morph-btn-label">Reset</span>
                  </button>
                )}
              </div>
            </div>

            {/* Display Name Input */}
            <div className="space-y-1.5">
              <label
                htmlFor="profile-display-name"
                className="block text-xs font-semibold text-[#C4B5FD]"
              >
                Display Name
              </label>
              <input
                id="profile-display-name"
                type="text"
                maxLength={120}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Enter your display name"
                required
                className="w-full surface-inset rounded-xl px-4 py-3 text-sm text-[#F8F7FC] placeholder-[#9B8FC7] focus:outline-none focus:border-[#C084FC]/60 transition-colors"
              />
            </div>

            {/* Preset Avatar Icons */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#C4B5FD]">
                Or Choose a Preset Avatar
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {PRESET_AVATARS.map((preset) => {
                  const selected = draftAvatar === preset.value;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setDraftAvatar(preset.value)}
                      className={`morph-btn p-2.5 rounded-2xl flex flex-col items-center gap-1.5 cursor-pointer ${
                        selected ? 'morph-explore' : 'morph-secondary opacity-85'
                      }`}
                    >
                      <UserAvatar name={user.name} avatarUrl={preset.value} size="sm" />
                      <span className="text-[11px] font-semibold text-[#E9D5FF]">
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <Button variant="dark" size="md" onClick={handleCancelEdit}>
                Cancel
              </Button>
              <Button variant="purple" size="md" type="submit" disabled={savingProfile}>
                <Check className="w-4 h-4" />
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </section>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Account Details */}
        <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-purple-200/12">
            <User className="w-4 h-4 text-[#C084FC]" />
            <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
              Account Information
            </h2>
          </div>

          <dl className="divide-y divide-purple-200/12 text-xs">
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-[#B7AEDB]">Account ID</dt>
              <dd className="font-mono-tabular text-[#E9D5FF] truncate max-w-[180px]">
                {user.id}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-[#B7AEDB]">Email Address</dt>
              <dd className="text-[#F8F7FC] font-medium truncate max-w-[190px]">
                {user.email}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-[#B7AEDB]">Membership</dt>
              <dd className={`font-semibold ${isLifetime ? 'text-[#C084FC]' : 'text-[#F8F7FC]'}`}>
                {isLifetime ? 'Lifetime Premium' : 'Free Plan'}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-[#B7AEDB]">Status</dt>
              <dd className="text-[#F8F7FC] font-medium">
                {isLifetime ? 'Permanent Active' : 'Standard'}
              </dd>
            </div>
            <div className="pt-3 flex items-center justify-between gap-4">
              <dt className="text-[#B7AEDB]">Created</dt>
              <dd className="font-mono-tabular text-[#C4B5FD]">
                {new Date(user.created_at).toLocaleDateString()}
              </dd>
            </div>
          </dl>
        </section>

        {/* Daily Usage / Subscription */}
        <section className="surface-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-purple-200/12">
              <Activity className="w-4 h-4 text-[#C084FC]" />
              <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
                Daily Signal Quota
              </h2>
            </div>

            {isLifetime ? (
              <div className="py-3 space-y-1.5">
                <div className="font-display text-xl font-extrabold text-[#E9D5FF]">
                  Unlimited Access
                </div>
                <p className="text-xs text-[#B7AEDB] leading-relaxed">
                  Lifetime Premium is permanently stored on your account and remains active across updates.
                </p>
              </div>
            ) : loading ? (
              <div className="py-3 text-xs text-[#B7AEDB]">Loading usage...</div>
            ) : (
              <div className="space-y-3 py-1">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-[#B7AEDB]">Used Today (Asia/Dhaka)</span>
                  <span className="font-mono-tabular text-lg font-bold text-[#F8F7FC]">
                    {signalsUsed} / 4
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[0, 1, 2, 3].map((slot) => (
                    <div
                      key={slot}
                      className={`h-2 rounded-full ${
                        slot < signalsUsed
                          ? signalsUsed >= 4
                            ? 'bg-red-500'
                            : 'bg-[#9333EA]'
                          : 'bg-[#2A1D52]'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-xs text-[#9D93C8]">
                  Resets daily at 00:00 Asia/Dhaka time.
                </p>
              </div>
            )}
          </div>

          {!isLifetime && (
            <Button
              variant="gold"
              morphRole="special"
              size="md"
              className="w-full"
              onClick={() => setCurrentTab('upgrade')}
            >
              <Crown className="w-4 h-4 text-[#4ADE80]" />
              Upgrade to Lifetime
            </Button>
          )}
        </section>
      </div>

      {/* Payment Request History */}
      <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-purple-200/12">
          <h2 className="font-display text-sm font-bold text-[#F8F7FC]">
            Payment Request History
          </h2>
          <span className="font-mono-tabular text-xs text-[#B7AEDB]">
            {requests.length} {requests.length === 1 ? 'request' : 'requests'}
          </span>
        </div>

        {loading ? (
          <div className="py-6 text-center text-xs text-[#B7AEDB]">Loading history...</div>
        ) : requests.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#9D93C8]">
            No payment verification requests submitted yet.
          </div>
        ) : (
          <div className="divide-y divide-purple-200/12">
            {requests.map((req) => (
              <div
                key={req.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-[#F8F7FC]">
                    {req.payment_method} ·{' '}
                    <span className="font-mono-tabular text-[#C084FC]">{req.amount}</span>
                  </div>
                  <div className="text-[#B7AEDB] font-mono-tabular">
                    TrxID: {req.transaction_id} · {new Date(req.created_at).toLocaleDateString()}
                  </div>
                </div>
                <div className="font-semibold shrink-0">
                  {req.status === 'APPROVED' && (
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approved
                    </span>
                  )}
                  {req.status === 'PENDING' && (
                    <span className="inline-flex items-center gap-1 text-[#C084FC]">
                      <Clock className="w-3.5 h-3.5" /> Pending
                    </span>
                  )}
                  {req.status === 'REJECTED' && (
                    <span className="inline-flex items-center gap-1 text-red-400">
                      <XCircle className="w-3.5 h-3.5" /> Rejected
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
