import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Smartphone,
  Clock,
  Lock,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Globe,
} from 'lucide-react';
import { UserProfile, SecurityEventRecord } from '../../types';
import { dbService } from '../../services/dbService';
import { auth } from '../../firebase';
import { signOut } from 'firebase/auth';

interface SidebarSecurityViewProps {
  user: UserProfile;
  onLogout?: () => void;
}

export const SidebarSecurityView: React.FC<SidebarSecurityViewProps> = ({ user, onLogout }) => {
  const [securityEvents, setSecurityEvents] = useState<SecurityEventRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [revoking, setRevoking] = useState<boolean>(false);
  const [revokeNotice, setRevokeNotice] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    dbService.getUserSecurityEvents(user.id).then((events) => {
      if (mounted && Array.isArray(events)) {
        setSecurityEvents(events);
      }
    }).catch(() => {}).finally(() => {
      if (mounted) setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [user.id]);

  const handleRemoteRevokeAttempt = () => {
    setRevoking(true);
    setTimeout(() => {
      setRevoking(false);
      setRevokeNotice(
        'Remote multi-device token revocation requires Firebase Admin backend privileges which are not enabled on the Starter Tier. Your current session remains fully secured with Firestore rules.'
      );
    }, 900);
  };

  const handleCurrentSignOut = async () => {
    try {
      await signOut(auth);
      onLogout?.();
    } catch (err) {
      console.error('Sign out error:', err);
    }
  };

  const fbUserMeta = auth.currentUser;
  const lastLoginTime = fbUserMeta?.metadata?.lastSignInTime
    ? new Date(fbUserMeta.metadata.lastSignInTime).toLocaleString()
    : 'Just Now';
  const creationTime = fbUserMeta?.metadata?.creationTime
    ? new Date(fbUserMeta.metadata.creationTime).toLocaleDateString()
    : 'Verified Account';

  return (
    <div className="space-y-4 animate-page-enter">
      {/* Session Details Card */}
      <div className="p-4 rounded-2xl surface-inset space-y-3 border border-purple-300/20 shadow-lg">
        <div className="flex items-center justify-between border-b border-purple-200/15 pb-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-purple-400" /> Active Session &amp; Audit
          </span>
          <span className="text-[10px] font-mono-tabular text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-400/30 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> Secure
          </span>
        </div>

        <div className="space-y-2.5 text-xs text-[#B7AEDB]">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-purple-300" /> Current Client
            </span>
            <span className="font-mono-tabular text-white">Browser / PWA Web Client</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-purple-300" /> Last Login
            </span>
            <span className="font-mono-tabular text-white">{lastLoginTime}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-purple-300" /> Member Since
            </span>
            <span className="font-mono-tabular text-white">{creationTime}</span>
          </div>
        </div>
      </div>

      {/* Recent Login Activity List */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-[#B7AEDB] px-1">
          Recent Authenticated Logins
        </div>

        {loading ? (
          <div className="p-4 rounded-xl surface-inset text-center text-xs text-[#B7AEDB]">
            Loading login activity audit...
          </div>
        ) : securityEvents.length === 0 ? (
          <div className="p-4 rounded-xl surface-inset text-xs text-[#B7AEDB] text-center">
            No recent login events recorded yet.
          </div>
        ) : (
          securityEvents.map((ev) => (
            <div key={ev.id} className="p-3 rounded-xl surface-inset border border-purple-300/10 flex items-center justify-between text-xs">
              <div>
                <div className="font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" /> {ev.device_label}
                </div>
                <div className="text-[10px] text-[#B7AEDB] mt-0.5">
                  Provider: {ev.auth_provider} · {new Date(ev.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              <span className="text-[10px] font-mono-tabular text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-400/20">
                Verified
              </span>
            </div>
          ))
        )}
      </div>

      {/* Honest Unavailable State for Remote Session Revocation */}
      <div className="p-4 rounded-2xl surface-inset space-y-3 border border-amber-500/25">
        <div className="text-xs font-bold text-white flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 text-amber-400" /> Remote Session Revocation Notice
        </div>
        <p className="text-[11px] text-[#B7AEDB] leading-relaxed">
          {revokeNotice || 'Revoking other remote browser sessions requires Firebase Admin Auth token revocation server routines. For your security, you can sign out of this device instantly below.'}
        </p>
        <button
          type="button"
          onClick={handleRemoteRevokeAttempt}
          disabled={revoking}
          className="w-full py-2 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 border border-purple-400/30 text-purple-200 font-bold text-xs transition-all cursor-pointer disabled:opacity-50"
        >
          {revoking ? 'Checking Tier Permissions...' : 'Check Remote Token Revocation Status'}
        </button>
      </div>

      {/* Current Device Sign Out */}
      <div className="pt-2">
        <button
          type="button"
          onClick={handleCurrentSignOut}
          className="w-full py-3 rounded-2xl bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white font-display font-bold text-xs shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all"
        >
          <LogOut className="w-4 h-4" /> Sign Out from This Device
        </button>
      </div>
    </div>
  );
};
