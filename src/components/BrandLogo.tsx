import React from 'react';

/**
 * Tactive brand mark: bold geometric "T" on a navy → teal tile,
 * with a light-teal accent block under the crossbar.
 */
export const BrandLogo: React.FC<{ size?: number; className?: string }> = ({ size = 36, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    role="img"
    aria-label="Tactive"
    className={`shrink-0 ${className}`}
  >
    <defs>
      <linearGradient id="tactive-tile" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#0F172A" />
        <stop offset="1" stopColor="#006B81" />
      </linearGradient>
      <linearGradient id="tactive-shine" x1="0" y1="0" x2="0" y2="20" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.14" />
        <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
      </linearGradient>
    </defs>
    {/* Tile */}
    <rect x="0" y="0" width="40" height="40" rx="10" fill="url(#tactive-tile)" />
    <rect x="0" y="0" width="40" height="20" rx="10" fill="url(#tactive-shine)" />
    {/* Crossbar */}
    <rect x="9" y="10" width="22" height="5.5" rx="1.5" fill="#FFFFFF" />
    {/* Stem */}
    <rect x="17" y="15.5" width="6" height="15" rx="1.5" fill="#FFFFFF" />
    {/* Accent */}
    <rect x="24.5" y="17.5" width="6.5" height="5" rx="1.25" fill="#5ED3E6" />
  </svg>
);
