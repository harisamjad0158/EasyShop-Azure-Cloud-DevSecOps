'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { TotalsTable, variantText } from '@/components/cart/Lines';
import ProductImage from '@/components/product/ProductImage';
import Notice from '@/components/ui/Notice';
import type { CustomerOrder } from '@/lib/commerce/orders-view';
import { productHref } from '@/lib/shops';
import { api, cn, formatPrice, orderNumber } from '@/lib/utils';

export const paymentText = ({ paymentMethod, paymentStatus, status }: Pick<CustomerOrder, 'paymentMethod' | 'paymentStatus' | 'status'>) => {
  const method = paymentMethod === 'paypal' ? 'PayPal' : 'Cash on delivery';
  if (paymentStatus === 'paid') return `${method}, paid`;
  if (paymentStatus === 'review') return `${method}, payment is being checked`;
  if (paymentStatus === 'failed' || status === 'cancelled') return `${method}, not paid`;
  return paymentMethod === 'paypal' ? 'PayPal, waiting for payment' : 'Cash on delivery, not paid yet';
};

const TONES: Record<string, string> = {
  pending: 'bg-accent text-[#1F2937]', processing: 'bg-[#1d4ed8] text-white', shipped: 'bg-[#1d4ed8] text-white',
  delivered: 'bg-[#15763c] text-white', cancelled: 'bg-[#586272] text-white',
};

export default function OrderCard({ order, open }: { order: CustomerOrder; open?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const pending = order.status === 'pending';
  const payable = pending && order.paymentMethod === 'paypal' && order.paymentStatus === 'pending';

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Please try again');
    }
    setBusy(false);
    setConfirming(false);
    router.refresh();
  };

  return (
    <details open={open} className="panel overflow-hidden" data-testid="order" data-id={order.id}>
      <summary className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4">
        <span className="font-semibold" data-testid="order-number">{orderNumber(order.id)}</span>
        <time dateTime={order.createdAt} className="text-sm text-muted" suppressHydrationWarning>{new Date(order.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</time>
        <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize', TONES[order.status])} data-testid="order-status">{order.status}</span>
        <span className="ml-auto font-bold tabular-nums">{formatPrice(order.totals.total)}</span>
        <span className="w-full text-sm text-muted" data-testid="payment-status">{paymentText(order)}</span>
      </summary>
      <div className="space-y-5 border-t p-5">
        {error && <Notice tone="error">{error}</Notice>}
        <ul className="divide-y">
          {order.items.map((item) => (
            <li key={item.productId} className="flex items-center gap-4 py-3 first:pt-0">
              <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded border bg-white"><ProductImage src={item.image} alt="" sizes="64px" className="p-1" /></span>
              <span className="min-w-0 flex-1"><Link href={productHref(item.productId)} className="line-clamp-2 text-sm font-medium hover:text-accent-text">{item.title}</Link><span className="text-xs text-muted">{[`${item.quantity} × ${formatPrice(item.price)}`, variantText(item)].filter(Boolean).join(' · ')}</span></span>
              <span className="text-sm font-semibold tabular-nums">{formatPrice(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="grid gap-6 border-t pt-5 sm:grid-cols-2">
          <address className="text-sm not-italic text-muted">
            <span className="mb-1 block font-semibold text-ink">Delivery to</span>
            {order.address.fullName}<br />{order.address.address}<br />{order.address.postalCode} {order.address.city}<br />{order.address.country}
            {order.contact && <><br />{order.contact.phone}</>}
          </address>
          <TotalsTable totals={order.totals} />
        </div>
        {pending && (
          <div className="flex flex-wrap items-center gap-3 border-t pt-5">
            {payable && <button type="button" className="btn-accent" disabled={busy} onClick={() => run(async () => { const { approveUrl } = await api<{ approveUrl: string }>('/api/payments/paypal/create', { body: { orderId: order.id } }); window.location.assign(approveUrl); })}>Pay with PayPal</button>}
            {payable && order.paypalStarted && <a className="btn-line" href={`/api/payments/paypal/return?order=${order.id}`}>Check payment</a>}
            {confirming ? (
              <>
                <span className="text-sm">Cancel this order?</span>
                <button type="button" className="btn-dark" disabled={busy} onClick={() => run(() => api(`/api/orders/${order.id}`, { method: 'DELETE' }))} data-testid="confirm-cancel">Yes, cancel it</button>
                <button type="button" className="btn-line" onClick={() => setConfirming(false)}>Keep it</button>
              </>
            ) : <button type="button" className="btn-line" onClick={() => setConfirming(true)} data-testid="cancel-order">Cancel order</button>}
          </div>
        )}
      </div>
    </details>
  );
}
