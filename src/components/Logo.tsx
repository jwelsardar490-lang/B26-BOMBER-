import React from 'react';
import { usePlatform } from '../context/PlatformContext';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showWordmark?: boolean;
}

export const QUOTEX_LOGO_SRC =
  '/assets/aistudio/file_000000001c208211b5fe4e6ecb5e58b1_52f3c57b.png';
export const GOLDVEST_LOGO_SRC =
  '/assets/aistudio/file_0000000039c08207a5290eb29800fa6f_ddfda163.png';

export const Logo: React.FC<LogoProps> = ({
  className = '',
  size = 'md',
  showWordmark = true,
}) => {
  const { isGoldvest } = usePlatform();

  const imageSizes = {
    sm: 'w-9 h-9 rounded-xl',
    md: 'w-10 h-10 rounded-xl',
    lg: 'w-16 h-16 rounded-2xl',
    xl: 'w-24 h-24 rounded-3xl',
  };

  const goldvestSizes = {
    sm: 'w-9 h-9',
    md: 'w-10 h-10',
    lg: 'w-16 h-16',
    xl: 'w-24 h-24',
  };

  if (isGoldvest) {
    return (
      <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
        <img
          src={GOLDVEST_LOGO_SRC}
          alt="B26 GOLDVEST"
          referrerPolicy="no-referrer"
          draggable={false}
          className={`${goldvestSizes[size]} object-contain shrink-0 pointer-events-none`}
        />
        {showWordmark && (
          <div className="flex flex-col leading-none">
            <span className="font-display font-extrabold tracking-tight text-current text-base md:text-lg whitespace-nowrap shrink-0">
              B26 <span className="gv-wordmark-accent text-[#8C6B32]">GOLDVEST</span>
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <img
        src={QUOTEX_LOGO_SRC}
        alt="B26 BOMBER"
        referrerPolicy="no-referrer"
        className={`${imageSizes[size]} object-cover border border-purple-300/20 shadow-sm shrink-0`}
      />
      {showWordmark && (
        <span className="font-display font-extrabold tracking-tight text-[#F8F7FC] text-base md:text-lg whitespace-nowrap shrink-0">
          B26 <span className="text-[#C084FC]">BOMBER</span>
        </span>
      )}
    </div>
  );
};

