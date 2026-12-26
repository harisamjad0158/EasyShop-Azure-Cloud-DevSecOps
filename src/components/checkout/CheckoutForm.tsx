'use client';

import { Banknote, Lock, ShoppingCart } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { TotalsTable, variantText } from '@/components/cart/Lines';
import ProductImage from '@/components/product/ProductImage';
import Empty from '@/components/ui/Empty';
import Notice from '@/components/ui/Notice';
import { clearCheckoutKey, getCheckoutKey } from '@/lib/commerce/browser-checkout';
import { useAppDispatch, useAppSelector } from '@/lib/state/hooks';
import { setCart, setCartOpen } from '@/lib/state/store';
import { quoteCart, toItems, type Quote } from '@/lib/state/sync';
import { api, cn, formatPrice } from '@/lib/utils';
import type { CartLine } from '@/types/product';

const PAYMENT_NOTES: Record<string, string> = {
  cancelled: 'You cancelled the PayPal payment. Nothing was charged and your cart is still here.',
  declined: 'PayPal declined the payment. Nothing was charged. You can try again or pay cash on delivery.',
  error: 'The payment could not be completed. Check your orders before you try again.',
  invalid: 'This payment link is not valid.',
};

type Props = {
  user: { name: string; email: string };
  buyNow: Pick<CartLine, 'productId' | 'quantity' | 'size' | 'color'> | null;
  paypal: { enabled: boolean; environment: string | null };
  payment?: string;
};

function Address({ prefix, name }: { prefix: 'shipping' | 'billing'; name?: string }) {
  const input = (key: string, label: string, field: string, maxLength: number, className = '', value?: string) => {
    const autoComplete = `${prefix} ${field}`;
    return (
      <label className={cn('block text-sm font-medium', className)}>{label}
        <input className="field mt-1.5" name={`${prefix}.${key}`} required maxLength={maxLength} autoComplete={autoComplete} defaultValue={value} pattern=".*\S.*" title="Please fill in this field" />
      </label>
    );
  };
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {input('title', 'Full name', 'name', 200, 'sm:col-span-2', name)}
      {input('streetAddress', 'Street and house number', 'street-address', 300, 'sm:col-span-2')}
      {input('zip', 'Postcode', 'postal-code', 20)}
      {input('city', 'City', 'address-level2', 100)}
      {input('country', 'Country', 'country-name', 100, 'sm:col-span-2')}
    </div>
  );
}

export default function CheckoutForm({ user, buyNow, paypal, payment }: Props) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const cart = useAppSelector((state) => state.cart);
  const [single, setSingle] = useState<Quote | null>(null);
  const [method, setMethod] = useState<'COD' | 'paypal'>('COD');
  const [sameBilling, setSameBilling] = useState(true);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    dispatch(setCartOpen(false));
    // A cancelled or declined payment closed its order, so the next try is a new one.
    if (payment) clearCheckoutKey();
  }, [dispatch, payment]);

  useEffect(() => {
    if (!buyNow) return;
    quoteCart([buyNow as CartLine]).then(setSingle).catch((reason: Error) => setError(reason.message));
  }, [buyNow]);

  const lines = buyNow ? (single?.items ?? []) : cart.lines;
  const totals = buyNow ? (single?.totals ?? null) : cart.totals;
  const ready = buyNow ? single !== null || Boolean(error) : cart.ready;

  if (!ready) return <div className="h-96 animate-pulse rounded-lg bg-surface" role="status" aria-label="Loading checkout" />;
  if (!lines.length) {
    return (
      <>
        {payment && PAYMENT_NOTES[payment] && <Notice tone="error">{PAYMENT_NOTES[payment]}</Notice>}
        <Empty icon={ShoppingCart} title="There is nothing to check out" text="Add a product to your cart first." href="/search" action="Start shopping" />
      </>
    );
  }
  const blocked = lines.some((line) => line.stock < line.quantity);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The button is disabled too, but a second click can arrive before React updates.
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(undefined);
    const data = new FormData(event.currentTarget);
    const address = (prefix: string) =>
      Object.fromEntries(['title', 'streetAddress', 'zip', 'city', 'country'].map((key) => [key, String(data.get(`${prefix}.${key}`) ?? '').trim()]));
    const shippingAddress = address('shipping');
    const payload = {
      contact: { email: String(data.get('email')).trim(), phone: String(data.get('phone')).trim() },
      shippingAddress,
      billingAddress: sameBilling ? shippingAddress : address('billing'),
      paymentMethod: method,
      items: toItems(lines),
      ...(buyNow ? { buyNow: true } : {}),
    };
    try {
      // The same order content keeps the same key, so a repeated request cannot create a second order.
      const { order } = await api<{ order: { _id: string } }>('/api/orders', { body: payload, headers: { 'Idempotency-Key': await getCheckoutKey(payload) } });
      if (method === 'paypal') {
        const { approveUrl } = await api<{ approveUrl: string }>('/api/payments/paypal/create', { body: { orderId: order._id } });
        window.location.assign(approveUrl);
        return;
      }
      clearCheckoutKey();
      if (!buyNow) dispatch(setCart({ lines: [], totals: null }));
      router.push(`/checkout/success?order=${order._id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The order could not be placed. Please try again.');
      submitting.current = false;
      setBusy(false);
    }
  }

  const card = 'panel space-y-5 p-5 sm:p-6';
  return (
    <form onSubmit={submit} className="grid items-start gap-6 lg:grid-cols-[1fr_24rem]" data-testid="checkout-form">
      <div className="min-w-0 space-y-6">
        {payment && PAYMENT_NOTES[payment] && <Notice tone="error">{PAYMENT_NOTES[payment]}</Notice>}
        <section className={card} aria-labelledby="contact-title">
          <h2 id="contact-title" className="text-lg">Contact</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium">Email<input className="field mt-1.5" type="email" name="email" required maxLength={254} autoComplete="email" defaultValue={user.email} /></label>
            <label className="block text-sm font-medium">Phone<input className="field mt-1.5" type="tel" name="phone" required minLength={6} maxLength={30} pattern="\+?[0-9 \(\)\/.\-]{6,30}" title="Digits, spaces and + ( ) / . -" autoComplete="tel" /></label>
          </div>
        </section>
        <section className={card} aria-labelledby="shipping-title">
          <h2 id="shipping-title" className="text-lg">Delivery address</h2>
          <Address prefix="shipping" name={user.name} />
          <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#FFC400]" checked={sameBilling} onChange={(event) => setSameBilling(event.target.checked)} /> The billing address is the same</label>
        </section>
        {!sameBilling && <section className={card} aria-labelledby="billing-title"><h2 id="billing-title" className="text-lg">Billing address</h2><Address prefix="billing" /></section>}
        <fieldset className={card}>
          <legend className="float-left w-full text-lg font-semibold">Payment</legend>
          <div className="clear-both grid gap-3">
            <label className={cn('flex items-start gap-4 rounded-md border p-4', method === 'COD' && 'border-accent ring-1 ring-accent')}>
              <input type="radio" name="method" className="mt-1 h-4 w-4 accent-[#FFC400]" checked={method === 'COD'} onChange={() => setMethod('COD')} data-testid="pay-cod" />
              <span className="flex-1 font-semibold">Cash on delivery<span className="block text-sm font-normal text-muted">Pay the courier when your order arrives.</span></span>
              <Banknote className="h-6 w-6 text-muted" aria-hidden />
            </label>
            <label className={cn('flex items-start gap-4 rounded-md border p-4', method === 'paypal' && 'border-accent ring-1 ring-accent', !paypal.enabled && 'opacity-70')}>
              <input type="radio" name="method" className="mt-1 h-4 w-4 accent-[#FFC400]" disabled={!paypal.enabled} checked={method === 'paypal'} onChange={() => setMethod('paypal')} data-testid="pay-paypal" />
              <span className="flex-1 font-semibold">
                PayPal{paypal.enabled && paypal.environment !== 'live' && <span className="ml-2 rounded bg-surface px-1.5 py-0.5 text-xs font-medium">{paypal.environment === 'mock' ? 'Mock, no real payment' : 'Sandbox, no real payment'}</span>}
                <span className="block text-sm font-normal text-muted">{paypal.enabled ? 'You confirm the payment on PayPal and come back here.' : 'Not set up on this server yet.'}</span>
              </span>
            </label>
          </div>
        </fieldset>
      </div>
      <section aria-labelledby="summary-title" className={cn(card, 'lg:sticky lg:top-40')}>
        <h2 id="summary-title" className="text-lg">Your order</h2>
        <ul className="max-h-72 space-y-3 overflow-y-auto">
          {lines.map((line) => (
            <li key={line.productId} className="flex items-center gap-3 text-sm" data-testid="checkout-line">
              <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded border bg-white"><ProductImage src={line.image} alt="" sizes="56px" className="p-1" /></span>
              <span className="min-w-0 flex-1"><span className="line-clamp-2">{line.title}</span><span className="text-xs text-muted">{[`Quantity ${line.quantity}`, variantText(line)].filter(Boolean).join(' · ')}</span></span>
              <span className="font-semibold tabular-nums">{formatPrice(line.price * line.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="border-t pt-5"><TotalsTable totals={totals} /></div>
        {blocked && <Notice tone="error">A product is no longer available in this quantity. Please change your cart.</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
        <button type="submit" className="btn-accent h-12 w-full text-base" disabled={busy || blocked || !totals} data-testid="place-order">
          <Lock className="h-4 w-4" aria-hidden /> {busy ? 'Please wait…' : method === 'paypal' ? 'Continue to PayPal' : 'Place order'}
        </button>
        <p className="text-xs text-muted">Prices and stock are checked again when you order.</p>
      </section>
    </form>
  );
}
