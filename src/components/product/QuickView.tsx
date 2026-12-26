'use client';

import Link from 'next/link';

import Dialog from '@/components/ui/Dialog';
import { productHref } from '@/lib/shops';
import { useAppDispatch, useAppSelector } from '@/lib/state/hooks';
import { setQuickView } from '@/lib/state/store';

import BuyBox from './BuyBox';
import { Price, Stock } from './Price';
import ProductImage from './ProductImage';

export default function QuickView() {
  const dispatch = useAppDispatch();
  const product = useAppSelector((state) => state.ui.quickView);
  if (!product) return null;
  const close = () => dispatch(setQuickView(null));

  return (
    <Dialog key={product.id} title="Quick view" onClose={close}>
      <div className="grid gap-6 p-5 md:grid-cols-2" data-testid="quick-view-dialog">
        <div className="relative aspect-[4/3] overflow-hidden rounded-lg border bg-white md:aspect-square">
          <ProductImage src={product.images[0]} alt={product.title} sizes="(min-width: 768px) 440px, 90vw" className="p-6" />
        </div>
        <div className="space-y-4">
          <h3 className="text-2xl">{product.title}</h3>
          <Price product={product} className="text-2xl" />
          <Stock stock={product.stock} className="text-sm" />
          <p className="line-clamp-3 text-sm text-muted">{product.description}</p>
          <BuyBox product={product} />
          <Link href={productHref(product.id)} onClick={close} className="link inline-block text-sm">View all details</Link>
        </div>
      </div>
    </Dialog>
  );
}
