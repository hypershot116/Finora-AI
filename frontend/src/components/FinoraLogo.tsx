import React, { useId } from 'react';

interface FinoraLogoProps {
  variant?: 'mark' | 'lockup';
  theme?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
  showBadge?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'w-8 h-8', text: 'text-sm', badge: 'text-[9px] px-1.5 py-0.5', sub: 'text-[10px]' },
  md: { box: 'w-9 h-9', text: 'text-sm', badge: 'text-[10px] px-1.5 py-0.5', sub: 'text-[11px]' },
  lg: { box: 'w-12 h-12', text: 'text-xl', badge: 'text-[11px] px-2 py-0.5', sub: 'text-xs' },
};

export const FinoraLogoMark: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `finoraBg-${uid}`;
  const markId = `finoraMark-${uid}`;
  const sparkId = `finoraSpark-${uid}`;
  const rimId = `finoraRim-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0b2c38" />
          <stop offset="52%" stopColor="#0f5c6e" />
          <stop offset="100%" stopColor="#14b8a6" />
        </linearGradient>
        <linearGradient id={markId} x1="16" y1="14" x2="46" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#a5f3fc" />
        </linearGradient>
        <linearGradient id={sparkId} x1="34" y1="34" x2="50" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#99f6e4" />
          <stop offset="55%" stopColor="#5eead4" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
        <linearGradient id={rimId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#5eead4" stopOpacity="0.18" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="15.25"
        stroke={`url(#${rimId})`}
        strokeWidth="1.5"
      />
      <path
        d="M17 19.5C17 16.7386 19.2386 14.5 22 14.5H43.5C45.3679 14.5 46.5882 16.4596 45.764 18.1363L44.2877 21.1394C43.7815 22.1691 42.7336 22.8214 41.5863 22.8214H25.2V29.3H36.2C38.1882 29.3 39.8 30.9118 39.8 32.9C39.8 34.8882 38.1882 36.5 36.2 36.5H25.2V45.9C25.2 48.1644 23.3644 50 21.1 50C18.8356 50 17 48.1644 17 45.9V19.5Z"
        fill={`url(#${markId})`}
      />
      <path
        d="M42.5 33.5C42.9 38.1 44.9 40.1 49.5 40.5C44.9 40.9 42.9 42.9 42.5 47.5C42.1 42.9 40.1 40.9 35.5 40.5C40.1 40.1 42.1 38.1 42.5 33.5Z"
        fill={`url(#${sparkId})`}
      />
    </svg>
  );
};

export const FinoraLogo: React.FC<FinoraLogoProps> = ({
  variant = 'lockup',
  theme = 'dark',
  size = 'md',
  subtitle,
  showBadge = false,
  className = '',
}) => {
  const s = SIZE_MAP[size];
  const isDark = theme === 'dark';

  if (variant === 'mark') {
    return <FinoraLogoMark className={`${s.box} shrink-0 drop-shadow-md ${className}`} />;
  }

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <FinoraLogoMark className={`${s.box} shrink-0 drop-shadow-md`} />
      <div className="leading-tight">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-extrabold tracking-tight ${s.text} ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            Finora{' '}
            <span className={isDark ? 'text-teal-300' : 'text-teal-600'}>AI</span>
          </span>
          {showBadge && (
            <span
              className={`font-bold rounded ${s.badge} ${
                isDark
                  ? 'bg-teal-300/20 text-teal-100 border border-teal-300/25'
                  : 'bg-teal-600/10 text-teal-700 border border-teal-600/20'
              }`}
            >
              BETA
            </span>
          )}
        </div>
        {subtitle && (
          <p className={`${s.sub} ${isDark ? 'text-cyan-100/65' : 'text-slate-500'}`}>
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
};
