import React from 'react';
import { cn } from '../ui';

export type BrandTone = 'original' | 'white' | 'emerald' | 'indigo' | 'dark' | 'blue' | 'rose';

interface BrandLogoProps {
  brand?: 'beliin' | 'anterin';
  tone?: BrandTone;
  className?: string;
  heightClass?: string;
}

const TONE_COLOR_CLASSES: Record<Exclude<BrandTone, 'original'>, string> = {
  white: 'bg-white',
  emerald: 'bg-emerald-700',
  indigo: 'bg-indigo-700',
  dark: 'bg-slate-900',
  blue: 'bg-brand-600',
  rose: 'bg-rose-600',
};

/**
 * Unboxed, transparent brand logo that adapts to dashboard theme colors
 * via CSS mask-image when `tone` is specified.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  brand = 'beliin',
  tone = 'original',
  className,
  heightClass = 'h-8',
}) => {
  const src = brand === 'anterin' ? '/brand/AnterIn.png' : '/brand/BeliIn.png';
  const alt = brand === 'anterin' ? 'AnterIn' : 'BeliIn';

  if (tone === 'original') {
    return (
      <img
        src={src}
        alt={alt}
        className={cn(heightClass, 'w-auto object-contain shrink-0 select-none', className)}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={alt}
      style={{
        WebkitMaskImage: `url(${src})`,
        maskImage: `url(${src})`,
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'left center',
        maskPosition: 'left center',
      }}
      className={cn(
        'inline-block shrink-0 select-none aspect-[2.813/1]',
        heightClass,
        TONE_COLOR_CLASSES[tone],
        className
      )}
    />
  );
};
