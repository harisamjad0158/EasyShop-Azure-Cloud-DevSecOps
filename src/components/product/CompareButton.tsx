'use client';

import { Scale } from 'lucide-react';

import { useAppSelector, useShop } from '@/lib/state/hooks';
import { cn } from '@/lib/utils';
import type { Product } from '@/types/product';

export default function CompareButton({ product, className, withLabel }: { product: Product; className?: string; withLabel?: boolean }) {
  const active = useAppSelector((state) => state.compare.items.some((item) => item.id === product.id));
  const { toggleCompare } = useShop();
  return (
    <button type="button" aria-pressed={active} aria-label={withLabel ? undefined : `Compare ${product.title}`} onClick={() => toggleCompare(product)} className={className}>
      <Scale className={cn('h-[18px] w-[18px]', active && 'text-accent-text')} aria-hidden />
      {withLabel && (active ? 'In comparison' : 'Compare')}
    </button>
  );
}
