import React, { useState, useEffect } from 'react';
import { Crown, Gem, Shield, TrendingUp, Zap, Compass } from 'lucide-react';

export interface PresetAvatar {
  id: string;
  value: string;
  label: string;
  gradient: string;
}

export const PRESET_AVATARS: PresetAvatar[] = [
  {
    id: 'crown',
    value: 'preset:crown',
    label: 'Crown',
    gradient: 'from-[#6D28D9] via-[#9333EA] to-[#C084FC]',
  },
  {
    id: 'gem',
    value: 'preset:gem',
    label: 'Crystal',
    gradient: 'from-[#4C1D95] via-[#7E22CE] to-[#A855F7]',
  },
  {
    id: 'trend',
    value: 'preset:trend',
    label: 'Bull',
    gradient: 'from-[#312E81] via-[#6D28D9] to-[#8B5CF6]',
  },
  {
    id: 'shield',
    value: 'preset:shield',
    label: 'Guard',
    gradient: 'from-[#3B0764] via-[#6B21A8] to-[#9333EA]',
  },
  {
    id: 'zap',
    value: 'preset:zap',
    label: 'Pulse',
    gradient: 'from-[#581C87] via-[#9333EA] to-[#D8B4FE]',
  },
  {
    id: 'compass',
    value: 'preset:compass',
    label: 'Core',
    gradient: 'from-[#1E1B4B] via-[#5B21B6] to-[#A855F7]',
  },
];

interface UserAvatarProps {
  name: string;
  avatarUrl?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  avatarUrl = '',
  size = 'md',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const sizeClasses = {
    sm: 'w-9 h-9 rounded-xl text-xs',
    md: 'w-12 h-12 rounded-xl text-lg',
    lg: 'w-16 h-16 rounded-2xl text-2xl',
    xl: 'w-20 h-20 rounded-2xl text-2xl',
  };

  const iconSizes = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-7 h-7',
    xl: 'w-8 h-8',
  };

  if (avatarUrl.startsWith('preset:')) {
    const preset = PRESET_AVATARS.find((p) => p.value === avatarUrl) || PRESET_AVATARS[0];
    const renderIcon = () => {
      switch (preset.id) {
        case 'crown':
          return <Crown className={`${iconSizes[size]} text-amber-300 drop-shadow`} />;
        case 'gem':
          return <Gem className={`${iconSizes[size]} text-[#F3E8FF] drop-shadow`} />;
        case 'trend':
          return <TrendingUp className={`${iconSizes[size]} text-emerald-300 drop-shadow`} />;
        case 'shield':
          return <Shield className={`${iconSizes[size]} text-[#E9D5FF] drop-shadow`} />;
        case 'zap':
          return <Zap className={`${iconSizes[size]} text-amber-200 drop-shadow`} />;
        default:
          return <Compass className={`${iconSizes[size]} text-[#E9D5FF] drop-shadow`} />;
      }
    };

    return (
      <div
        className={`${sizeClasses[size]} bg-gradient-to-br ${preset.gradient} border border-purple-200/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_14px_rgba(12,6,30,0.55)] flex items-center justify-center shrink-0 ${className}`}
      >
        {renderIcon()}
      </div>
    );
  }

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClasses[size]} object-cover border border-purple-200/35 shadow-[0_6px_14px_rgba(12,6,30,0.5)] shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClasses[size]} bg-gradient-to-br from-[#3B2873] to-[#231547] border border-purple-200/30 text-[#F8F7FC] flex items-center justify-center font-display font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] shrink-0 ${className}`}
    >
      {name.charAt(0).toUpperCase() || 'T'}
    </div>
  );
};
