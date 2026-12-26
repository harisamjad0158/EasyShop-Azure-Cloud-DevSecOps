'use client';

import { Heart } from 'lucide-react';

import { useAppSelector, useShop } from '@/lib/state/hooks';
import { cn } from '@/lib/utils';
import type { Product } from '@/types/product';

export default function WishButton({ product, className, withLabel }: { product: Pick<Product, 'id' | 'title'>; className?: string; withLabel?: boolean }) {
  const saved = useAppSelector((state) => state.wishlist.ids.includes(product.id));
  const { toggleWish } = useShop();
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={withLabel ? undefined : `Save ${product.title} to wishlist`}
      onClick={() => toggleWish(product.id, product.title)}
      className={className}
      data-testid="wish"
    >
      <Heart className={cn('h-[18px] w-[18px]', saved && 'fill-[#dc2626] text-[#dc2626]')} aria-hidden />
      {withLabel && (saved ? 'On your wishlist' : 'Add to wishlist')}
    </button>
  );
}
