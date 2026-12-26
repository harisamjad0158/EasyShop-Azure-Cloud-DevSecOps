'use client';

import { Trash2 } from 'lucide-react';
import Link from 'next/link';

import ProductImage from '@/components/product/ProductImage';
import Quantity from '@/components/ui/Quantity';
import { colorOf, productHref } from '@/lib/shops';
import { useShop } from '@/lib/state/hooks';
import { limitFor } from '@/lib/state/store';
import { formatPrice } from '@/lib/utils';
import type { CartLine, Totals } from '@/types/product';

export const variantText = (line: { size?: string; color?: string }) =>
  [line.color && colorOf(line.color).name, line.size && `Size ${line.size.toUpperCase()}`].filter(Boolean).join(', ');

export function CartLines({ lines, onNavigate }: { lines: CartLine[]; onNavigate?: () => void }) {
  const { setQuantity, remove } = useShop();
  return (
    <ul className="divide-y">
      {lines.map((line) => (
        <li key={line.productId} className="flex gap-4 py-4" data-testid="cart-line" data-id={line.productId}>
          <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md border bg-white sm:h-24 sm:w-24"><ProductImage src={line.image} alt="" sizes="96px" className="p-1.5" /></span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex items-start justify-between gap-3">
              <Link href={productHref(line.productId)} onClick={onNavigate} className="line-clamp-2 text-sm font-medium hover:text-accent-text">{line.title}</Link>
              <p className="shrink-0 font-semibold tabular-nums">{formatPrice(line.price * line.quantity)}</p>
            </div>
            <p className="text-xs text-muted">{[variantText(line), `${formatPrice(line.price)} each`].filter(Boolean).join(' · ')}</p>
            {line.stock === 0 && <p className="text-xs font-medium text-danger">Sold out. Remove it to continue.</p>}
            <div className="mt-auto flex items-center justify-between">
              <Quantity value={line.quantity} max={limitFor(line.stock)} label={line.title} onChange={(value) => setQuantity(line, value)} />
              <button type="button" className="icon-btn h-10 w-10 text-muted" aria-label={`Remove ${line.title}`} onClick={() => remove(line.productId)} data-testid="remove-line"><Trash2 className="h-4 w-4" aria-hidden /></button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Amounts calculated by the server. */
export function TotalsTable({ totals }: { totals: Totals | null }) {
  const rows: [string, number | undefined][] = [['Subtotal', totals?.subtotal], ['Shipping (flat rate)', totals?.shipping], ['Tax (flat demo rate)', totals?.tax]];
  return (
    <dl className="space-y-2 text-sm" data-testid="totals">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between"><dt className="text-muted">{label}</dt><dd className="tabular-nums">{value === undefined ? '…' : formatPrice(value)}</dd></div>
      ))}
      <div className="flex justify-between border-t pt-3 text-lg font-bold"><dt>Total</dt><dd className="tabular-nums" data-testid="total">{totals ? formatPrice(totals.total) : '…'}</dd></div>
    </dl>
  );
}
