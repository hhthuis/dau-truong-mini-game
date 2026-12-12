import React from 'react';

interface BrandLogoProps {
  onClick?: () => void;
  subtitle?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ onClick, subtitle }) => {
  const content = (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '12px' }}>
      <svg
        width="44"
        height="44"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <rect x="2" y="6" width="60" height="54" rx="18" fill="#0c0820" opacity="0.45" />
        <rect x="2" y="2" width="60" height="54" rx="18" fill="url(#logo_bg)" stroke="#fff" strokeOpacity="0.24" strokeWidth="2.5" />
        <rect x="11" y="16" width="42" height="26" rx="11" fill="#181236" />
        {/* D-Pad */}
        <path d="M21 24v10M16 29h10" stroke="#ffd23f" strokeWidth="4.2" strokeLinecap="round" />
        {/* Arcade buttons */}
        <circle cx="38" cy="26" r="3.6" fill="#25e2f5" />
        <circle cx="45" cy="31" r="3.6" fill="#ff5e7e" />
        <circle cx="37" cy="34" r="2.8" fill="#2ee59d" />
        {/* Crown spark top */}
        <path d="M25 12l3.5-4 3.5 3 3.5-3 3.5 4" stroke="#ffd23f" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <defs>
          <linearGradient id="logo_bg" x1="6" y1="4" x2="58" y2="56" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8452ff" />
            <stop offset="1" stopColor="#4628b8" />
          </linearGradient>
        </defs>
      </svg>
      <span style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
        <span
          style={{
            fontSize: '1.55rem',
            fontWeight: 900,
            letterSpacing: '0.03em',
            lineHeight: 1,
            color: 'var(--text-primary)',
          }}
        >
          <span>ĐẤU </span><span style={{ color: 'var(--accent-yellow)' }}>TRƯỜNG</span>
        </span>
        {subtitle ? (
          <span
            className="hide-on-compact-mobile"
            style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)', marginTop: '2px' }}
          >
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        style={{
          background: 'transparent',
          border: 0,
          padding: '4px 6px',
          borderRadius: '14px',
          cursor: 'pointer',
          minHeight: '44px',
          display: 'inline-flex',
          alignItems: 'center',
        }}
        aria-label="Về trang đầu Đấu Trường Mini Game"
      >
        {content}
      </button>
    );
  }

  return content;
};
