'use client';

import { ShoppingCart } from 'lucide-react';
import Link from 'next/link';

import Empty from '@/components/ui/Empty';
import { useAppSelector, useShop } from '@/lib/state/hooks';

import { CartLines, TotalsTable } from './Lines';

export default function CartPage() {
  const { lines, ready, totals } = useAppSelector((state) => state.cart);
  const { clear } = useShop();
  if (!ready) return <div className="h-64 animate-pulse rounded-lg bg-surface" role="status" aria-label="Loading your cart" />;
  if (!lines.length) return <Empty icon={ShoppingCart} title="Your cart is empty" text="Products you add are kept here, even if you close the browser." href="/search" action="Start shopping" />;

  const blocked = lines.some((line) => line.stock === 0);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
      <section aria-label="Products" className="panel px-4 sm:px-6">
        <CartLines lines={lines} />
        <div className="flex flex-wrap justify-between gap-3 border-t py-4">
          <Link href="/search" className="link text-sm">Continue shopping</Link>
          <button type="button" className="text-sm font-medium text-danger hover:underline" onClick={clear} data-testid="clear-cart">Empty cart</button>
        </div>
      </section>
      <section aria-label="Order summary" className="panel space-y-5 p-6 lg:sticky lg:top-40">
        <h2 className="text-lg">Order summary</h2>
        <TotalsTable totals={totals} />
        {blocked ? <button type="button" className="btn-accent w-full" disabled>Proceed to checkout</button> : <Link href="/checkout" className="btn-accent w-full" data-testid="checkout">Proceed to checkout</Link>}
      </section>
    </div>
  );
}
