import React from 'react';

interface BrandLogoProps {
  size?: number;
  variant?: 'auto' | 'light' | 'dark';
  className?: string;
}

/**
 * Arooj Noorani Qaida sanctuary arch emblem enclosing a crescent moon and eight-point star.
 * Automatically switches palette between warm parchment (light) and deep charcoal (dark).
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 40,
  variant = 'auto',
  className = '',
}) => {
  const isForcedLight = variant === 'light';
  const isForcedDark = variant === 'dark';

  const bgClass = isForcedLight
    ? 'fill-[#F5EFE2]'
    : isForcedDark
    ? 'fill-[#1C1A17]'
    : 'fill-[#F5EFE2] dark:fill-[#1C1A17]';

  const ringClass = isForcedLight
    ? 'stroke-[#B68B3A]'
    : isForcedDark
    ? 'stroke-[#C99D4A]'
    : 'stroke-[#B68B3A] dark:stroke-[#C99D4A]';

  const archClass = isForcedLight
    ? 'fill-[#1C1A17]'
    : isForcedDark
    ? 'fill-[#F5EFE2]'
    : 'fill-[#1C1A17] dark:fill-[#F5EFE2]';

  const trimClass = isForcedLight
    ? 'stroke-[#C99D4A]'
    : isForcedDark
    ? 'stroke-[#B68B3A]'
    : 'stroke-[#C99D4A] dark:stroke-[#B68B3A]';

  const emblemClass = isForcedLight
    ? 'fill-[#F5EFE2]'
    : isForcedDark
    ? 'fill-[#1C1A17]'
    : 'fill-[#F5EFE2] dark:fill-[#1C1A17]';

  const starClass = isForcedLight
    ? 'fill-[#C99D4A]'
    : isForcedDark
    ? 'fill-[#9E7428]'
    : 'fill-[#C99D4A] dark:fill-[#9E7428]';

  const maskId = `arooj-crescent-${variant}-${size}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      role="img"
      aria-label="Arooj Noorani Qaida sanctuary arch emblem"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <mask id={maskId}>
          <rect width="512" height="512" fill="white" />
          <circle cx="282" cy="264" r="66" fill="black" />
        </mask>
      </defs>
      <rect className={bgClass} width="512" height="512" rx="108" />
      <rect
        className={ringClass}
        x="28"
        y="28"
        width="456"
        height="456"
        rx="88"
        fill="none"
        strokeWidth="6"
        strokeOpacity="0.48"
      />
      <path
        className={archClass}
        d="M256 76 C214 114, 126 172, 126 268 L126 424 L386 424 L386 268 C386 172, 298 114, 256 76 Z"
      />
      <path
        className={trimClass}
        d="M256 102 C222 135, 148 186, 148 268 L148 402 L364 402 L364 268 C364 186, 290 135, 256 102 Z"
        fill="none"
        strokeWidth="5"
        strokeOpacity="0.82"
      />
      <line
        className={trimClass}
        x1="108"
        y1="426"
        x2="404"
        y2="426"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <circle className={emblemClass} cx="246" cy="284" r="78" mask={`url(#${maskId})`} />
      <g transform="translate(298, 224)">
        <rect className={starClass} x="-21" y="-21" width="42" height="42" rx="2" />
        <rect className={starClass} x="-21" y="-21" width="42" height="42" rx="2" transform="rotate(45)" />
        <circle className={emblemClass} cx="0" cy="0" r="7" />
      </g>
    </svg>
  );
};
