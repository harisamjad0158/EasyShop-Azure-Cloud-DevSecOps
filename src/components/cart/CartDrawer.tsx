'use client';

import { ShoppingCart } from 'lucide-react';
import Link from 'next/link';

import Dialog from '@/components/ui/Dialog';
import { useAppDispatch, useAppSelector } from '@/lib/state/hooks';
import { setCartOpen } from '@/lib/state/store';
import { formatPrice } from '@/lib/utils';

import { CartLines } from './Lines';

export default function CartDrawer() {
  const dispatch = useAppDispatch();
  const open = useAppSelector((state) => state.ui.cartOpen);
  const { lines, totals } = useAppSelector((state) => state.cart);
  if (!open) return null;
  const close = () => dispatch(setCartOpen(false));
  const blocked = lines.some((line) => line.stock === 0);

  return (
    <Dialog
      title={`Your cart (${lines.reduce((sum, line) => sum + line.quantity, 0)})`} side="right" onClose={close}
      footer={lines.length > 0 && (
        <div className="space-y-3">
          <p className="flex justify-between text-lg font-bold"><span>Subtotal</span><span className="tabular-nums" data-testid="drawer-subtotal">{formatPrice(totals?.subtotal ?? lines.reduce((sum, line) => sum + line.price * line.quantity, 0))}</span></p>
          <p className="text-xs text-muted">Shipping and tax are added at checkout.</p>
          <div className="grid grid-cols-2 gap-3">
            <Link href="/cart" onClick={close} className="btn-line">View cart</Link>
            {blocked ? <button type="button" className="btn-accent" disabled>Checkout</button> : <Link href="/checkout" onClick={close} className="btn-accent" data-testid="drawer-checkout">Checkout</Link>}
          </div>
        </div>
      )}
    >
      <div className="px-5" data-testid="cart-drawer">
        {lines.length ? <CartLines lines={lines} onNavigate={close} /> : (
          <div className="flex flex-col items-center gap-3 py-20 text-center">
            <ShoppingCart className="h-10 w-10 text-muted" aria-hidden />
            <p className="font-semibold">Your cart is empty</p>
            <Link href="/search" onClick={close} className="btn-accent">Start shopping</Link>
          </div>
        )}
      </div>
    </Dialog>
  );
}
