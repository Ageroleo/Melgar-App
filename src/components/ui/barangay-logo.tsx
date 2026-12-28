import Image from 'next/image';
import { BARANGAY_INFO } from '@/lib/constants/barangay';
import { cn } from '@/lib/utils';

interface BarangayLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  priority?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { px: 36, cls: 'h-9 w-9' },
  md: { px: 40, cls: 'h-10 w-10' },
  lg: { px: 48, cls: 'h-12 w-12' },
  xl: { px: 64, cls: 'h-16 w-16' },
} as const;

/**
 * Official Barangay Melgar A civic seal component.
 */
export function BarangayLogo({
  size = 'md',
  priority = false,
  className,
}: BarangayLogoProps) {
  const { px, cls } = SIZE_MAP[size];

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full',
        cls,
        className
      )}
    >
      <Image
        src="/images/barangay-logo.png"
        alt={`${BARANGAY_INFO.name} official seal`}
        width={px}
        height={px}
        priority={priority}
        className="h-full w-full object-contain"
      />
    </span>
  );
}
