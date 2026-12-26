'use client';

import { ShoppingCart, Zap } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import Quantity from '@/components/ui/Quantity';
import { colorOf } from '@/lib/shops';
import { useAppDispatch, useAppSelector, useShop } from '@/lib/state/hooks';
import { limitFor, setQuickView } from '@/lib/state/store';
import { cn } from '@/lib/utils';
import type { Product } from '@/types/product';

import CompareButton from './CompareButton';
import WishButton from './WishButton';

/** Options, quantity and buy buttons, used on the product page and in Quick view. */
export default function BuyBox({ product }: { product: Product }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { add } = useShop();
  const inCart = useAppSelector((state) => state.cart.lines.find((line) => line.productId === product.id)?.quantity ?? 0);
  const [quantity, setQuantity] = useState(1);
  const [size, setSize] = useState(product.sizes.length === 1 ? product.sizes[0] : undefined);
  const [color, setColor] = useState(product.colors.length === 1 ? product.colors[0] : undefined);
  const [missing, setMissing] = useState(false);

  const complete = (!product.sizes.length || size) && (!product.colors.length || color);
  const soldOut = product.stock === 0;

  const act = (action: () => void) => {
    setMissing(!complete);
    if (complete) action();
  };
  const buyNow = () => {
    dispatch(setQuickView(null));
    router.push(`/checkout?${new URLSearchParams({ buy: product.id, qty: String(quantity), ...(size ? { size } : {}), ...(color ? { color } : {}) })}`);
  };
  const toCart = async () => {
    dispatch(setQuickView(null));
    await add(product, { quantity, size, color });
  };

  return (
    <div className="space-y-5" data-testid="buy-box">
      {product.colors.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Colour{color && <span className="text-muted">: {colorOf(color).name}</span>}</legend>
          <div className="flex flex-wrap gap-2">
            {product.colors.map((value) => (
              <button
                key={value} type="button" aria-pressed={color === value} aria-label={colorOf(value).name} onClick={() => setColor(value)}
                className={cn('h-10 w-10 rounded-full border-2 p-1', color === value ? 'border-ink' : 'border-line')} data-testid="color"
              >
                <span className="block h-full w-full rounded-full border border-black/20" style={{ background: colorOf(value).swatch }} />
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {product.sizes.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Size</legend>
          <div className="flex flex-wrap gap-2">
            {product.sizes.map((value) => (
              <button
                key={value} type="button" aria-pressed={size === value} onClick={() => setSize(value)} data-testid="size"
                className={cn('h-10 min-w-11 rounded-md border px-3 text-sm font-medium uppercase', size === value ? 'border-ink bg-ink text-page' : 'bg-card hover:border-ink')}
              >
                {value}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {missing && !complete && <p role="alert" className="text-sm font-medium text-danger">Please choose {[!color && product.colors.length > 0 && 'a colour', !size && product.sizes.length > 0 && 'a size'].filter(Boolean).join(' and ')} first.</p>}

      <div className="flex flex-wrap items-center gap-3">
        <Quantity value={quantity} max={limitFor(product.stock)} label={product.title} onChange={setQuantity} />
        {inCart > 0 && <p className="text-sm text-muted">{inCart} in your cart</p>}
      </div>
      <div className="grid gap-3 min-[420px]:grid-cols-2">
        <button type="button" className="btn-accent h-12" disabled={soldOut} onClick={() => act(toCart)} data-testid="buybox-add">
          <ShoppingCart className="h-5 w-5" aria-hidden /> {soldOut ? 'Sold out' : 'Add to cart'}
        </button>
        <button type="button" className="btn-dark h-12" disabled={soldOut} onClick={() => act(buyNow)} data-testid="buy-now">
          <Zap className="h-5 w-5" aria-hidden /> Buy now
        </button>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
        <WishButton product={product} withLabel className="inline-flex h-9 items-center gap-2 hover:text-accent-text" />
        <CompareButton product={product} withLabel className="inline-flex h-9 items-center gap-2 hover:text-accent-text" />
      </div>
    </div>
  );
}
