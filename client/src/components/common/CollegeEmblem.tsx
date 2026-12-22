import React from 'react';

interface CollegeEmblemProps {
  variant: 'jspm' | 'rscoe';
  className?: string;
}

/**
 * Clean institutional vector crests styled in the exact JSPM's RSCOE palette
 * (#8a3a3a maroon & #eac262 mustard gold).
 * To use official raster logos instead, place them in client/public/assets/
 * (jspm_logo.png / rscoe_logo.png) and swap the <img> tags in InstitutionalHeader.tsx.
 */
export const CollegeEmblem: React.FC<CollegeEmblemProps> = ({ variant, className = 'w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20' }) => {
  if (variant === 'jspm') {
    return (
      <svg
        viewBox="0 0 100 100"
        className={className}
        role="img"
        aria-label="JSPM Academic Crest"
      >
        <defs>
          <linearGradient id="jspmGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f3d483" />
            <stop offset="100%" stopColor="#d4a942" />
          </linearGradient>
        </defs>
        <polygon points="50,6 92,50 50,94 8,50" fill="#ffffff" stroke="#8a3a3a" strokeWidth="3.5" />
        <polygon points="50,14 84,50 50,86 16,50" fill="none" stroke="url(#jspmGold)" strokeWidth="1.8" />
        <circle cx="50" cy="44" r="16" fill="#8a3a3a" fillOpacity="0.09" stroke="#8a3a3a" strokeWidth="1.8" />
        {/* Stylized open book */}
        <path
          d="M39 48 C43 44, 48 45, 50 48 C52 45, 57 44, 61 48 L61 38 C57 35, 52 36, 50 39 C48 36, 43 35, 39 38 Z"
          fill="#8a3a3a"
        />
        <circle cx="50" cy="31" r="2.8" fill="#eac262" stroke="#8a3a3a" strokeWidth="1" />
        {/* Ribbon */}
        <path d="M18 71 L82 71 L76 80 L82 88 L18 88 L24 80 Z" fill="#8a3a3a" />
        <text
          x="50"
          y="83"
          textAnchor="middle"
          fontFamily="Inter, sans-serif"
          fontSize="11.5"
          fontWeight="700"
          letterSpacing="1.2"
          fill="#ffffff"
        >
          JSPM
        </text>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label="RSCOE Academic Crest"
    >
      <circle cx="50" cy="44" r="34" fill="#ffffff" stroke="#8a3a3a" strokeWidth="3.2" />
      <circle cx="50" cy="44" r="28" fill="#8a3a3a" fillOpacity="0.06" stroke="#eac262" strokeWidth="2.2" />
      {/* Academic shield */}
      <path
        d="M34 28 L66 28 L66 46 C66 56, 58 63, 50 66 C42 63, 34 56, 34 46 Z"
        fill="#8a3a3a"
      />
      <path
        d="M38 32 L62 32 L62 45 C62 53, 56 59, 50 62 C44 59, 38 53, 38 45 Z"
        fill="none"
        stroke="#eac262"
        strokeWidth="1.5"
      />
      {/* Gear & torch motif representing engineering */}
      <rect x="48.2" y="38" width="3.6" height="17" rx="1" fill="#ffffff" />
      <polygon points="44,39 56,39 50,33" fill="#eac262" />
      <circle cx="50" cy="47" r="6" fill="none" stroke="#eac262" strokeWidth="1.8" />
      {/* Ribbon */}
      <path d="M12 73 L88 73 L82 82 L88 90 L12 90 L18 82 Z" fill="#8a3a3a" />
      <text
        x="50"
        y="85"
        textAnchor="middle"
        fontFamily="Inter, sans-serif"
        fontSize="11.5"
        fontWeight="700"
        letterSpacing="1.4"
        fill="#ffffff"
      >
        RSCOE
      </text>
    </svg>
  );
};
