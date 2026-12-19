import React from 'react';
import { ArrowRight } from 'lucide-react';

export type MorphRole = 'primary' | 'secondary' | 'special' | 'explore' | 'danger';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'gold' | 'purple' | 'silver' | 'dark' | 'outline' | 'danger';
  morphRole?: MorphRole;
  size?: 'sm' | 'md' | 'lg';
  showArrow?: boolean;
  children: React.ReactNode;
}

const DEFAULT_ROLE_BY_VARIANT: Record<NonNullable<ButtonProps['variant']>, MorphRole> = {
  purple: 'primary',
  gold: 'special',
  silver: 'secondary',
  dark: 'secondary',
  outline: 'secondary',
  danger: 'danger',
};

const ROLE_CLASS: Record<MorphRole, string> = {
  primary: 'morph-primary',
  secondary: 'morph-secondary',
  special: 'morph-special',
  explore: 'morph-explore',
  danger: 'morph-danger',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'purple',
  morphRole,
  size = 'md',
  showArrow = true,
  children,
  className = '',
  disabled,
  type = 'button',
  ...props
}) => {
  const resolvedRole = morphRole ?? DEFAULT_ROLE_BY_VARIANT[variant];

  const baseStyles =
    'morph-btn inline-flex items-center justify-between gap-2.5 font-display font-bold tracking-wide text-3d whitespace-nowrap shrink-0 cursor-pointer select-none disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C084FC]';

  const sizes = {
    sm: showArrow
      ? 'text-xs pl-3.5 pr-1.5 py-1.5 min-h-[38px] rounded-full'
      : 'text-xs px-3.5 py-2 min-h-[38px] rounded-full justify-center',
    md: showArrow
      ? 'text-sm pl-4 pr-1.5 py-1.5 min-h-[44px] rounded-full'
      : 'text-sm px-5 py-2.5 min-h-[44px] rounded-full justify-center',
    lg: showArrow
      ? 'text-sm md:text-base pl-5 pr-2 py-2 min-h-[52px] rounded-full'
      : 'text-sm md:text-base px-6 py-3.5 min-h-[52px] rounded-full justify-center',
  };

  const orbSizes = {
    sm: 'w-7 h-7',
    md: 'w-8 h-8',
    lg: 'w-9 h-9',
  };

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-4 h-4',
  };

  return (
    <button
      type={type}
      disabled={disabled}
      className={`${baseStyles} ${ROLE_CLASS[resolvedRole]} ${sizes[size]} ${className}`}
      {...props}
    >
      <span className="morph-btn-label inline-flex items-center justify-center gap-2 flex-1 min-w-0">
        {children}
      </span>

      {showArrow && (
        <span className={`morph-orb ${orbSizes[size]}`} aria-hidden="true">
          <ArrowRight className={`morph-arrow ${iconSizes[size]} text-white`} />
        </span>
      )}
    </button>
  );
};
