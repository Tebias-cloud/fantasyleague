'use client';

/* Official Riot Data Dragon static CDN icons with deterministic 2-step fallback. */
/* eslint-disable @next/next/no-img-element */

import { useState } from 'react';
import { FALLBACK_DDRAGON_VERSION, getProfileIconUrl } from '@/lib/ddragon';

const failedAvatarUrls = new Set<string>();

interface RiotAvatarProps {
  iconId: number | null | undefined;
  name: string;
  ddragonVersion?: string;
  size?: 'xs' | 'sm' | 'md';
  highlight?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<RiotAvatarProps['size']>, string> = {
  xs: 'w-5 h-5 text-[10px]',
  sm: 'w-6 h-6 text-[11px]',
  md: 'w-9 h-9 text-sm',
};

/**
 * Renders an official Riot Data Dragon summoner icon with zero-broken-image guarantee:
 * 1) `profileicon/{iconId}.png`
 * 2) fallback to `profileicon/0.png`
 * 3) fallback to a sharp monogram initial in Barlow Condensed
 */
export default function RiotAvatar({
  iconId,
  name,
  ddragonVersion = FALLBACK_DDRAGON_VERSION,
  size = 'md',
  highlight = false,
  className = '',
}: RiotAvatarProps) {
  const primaryUrl = getProfileIconUrl(ddragonVersion, iconId);
  const fallbackUrl = getProfileIconUrl(ddragonVersion, 0);

  const [failedStep, setFailedStep] = useState<0 | 1 | 2>(() => {
    if (failedAvatarUrls.has(fallbackUrl)) return 2;
    if (failedAvatarUrls.has(primaryUrl)) return 1;
    return 0;
  });

  const activeUrl =
    failedStep === 0 && !failedAvatarUrls.has(primaryUrl)
      ? primaryUrl
      : failedStep <= 1 && !failedAvatarUrls.has(fallbackUrl)
        ? fallbackUrl
        : null;

  const initial = (name.trim()[0] || '?').toUpperCase();
  const borderClass = highlight
    ? 'border-[#C89B3C]/65'
    : 'border-white/[0.12]';

  if (!activeUrl) {
    return (
      <span
        aria-label={name}
        title={name}
        className={`inline-flex items-center justify-center rounded-sm bg-[#161B26] border ${borderClass} font-display font-bold text-slate-200 select-none shrink-0 ${SIZE_CLASSES[size]} ${className}`}
      >
        {initial}
      </span>
    );
  }

  return (
    <img
      src={activeUrl}
      alt={name}
      title={name}
      loading="lazy"
      decoding="async"
      onError={() => {
        failedAvatarUrls.add(activeUrl);
        setFailedStep((prev) => {
          if (activeUrl === primaryUrl && primaryUrl !== fallbackUrl) {
            return prev < 1 ? 1 : 2;
          }
          return 2;
        });
      }}
      className={`rounded-sm object-cover bg-[#0A0D13] border ${borderClass} shrink-0 ${SIZE_CLASSES[size]} ${className}`}
    />
  );
}
