'use client';

import { ThemeProvider } from 'next-themes';
import { useEffect, useRef, useState } from 'react';
import { Provider } from 'react-redux';

import { makeStore, setCart, setCompare, setWishlist } from '@/lib/state/store';
import { fetchCart, isId, isLine, load, quoteCart, store as save, toItems, type Quote } from '@/lib/state/sync';
import { api } from '@/lib/utils';
import type { Product, SessionUser } from '@/types/product';

const isCompared = (value: unknown): value is Pick<Product, 'id' | 'title' | 'images'> => {
  const item = value as Product | null;
  return typeof item?.id === 'string' && typeof item.title === 'string' && Array.isArray(item.images);
};

type Props = { user: SessionUser | null; nonce?: string; children: React.ReactNode };

export default function Providers({ user, nonce, children }: Props) {
  const [store] = useState(() => makeStore(user));
  const started = useRef(false);

  useEffect(() => {
    const { dispatch, getState, subscribe } = store;

    // 1. Load what was saved: guests from this browser, customers from the server.
    const start = async () => {
      const guestLines = load('cart', isLine);
      const guestWishes = load('wishlist', isId);
      dispatch(setCompare(load('compare', isCompared)));
      if (!user) {
        dispatch(setCart({ lines: guestLines }));
        dispatch(setWishlist(guestWishes));
        return;
      }
      try {
        if (guestLines.length) {
          const merged = await api<Quote>('/api/cart/merge', { body: { items: toItems(guestLines) } });
          save('cart', []);
          dispatch(setCart({ lines: merged.items.filter((line) => line.stock > 0) }));
        } else {
          dispatch(setCart({ lines: await fetchCart() }));
        }
      } catch {
        dispatch(setCart({ lines: guestLines }));
      }
      try {
        const { productIds } = await (guestWishes.length
          ? api<{ productIds: string[] }>('/api/wishlist', { body: { productIds: guestWishes } })
          : api<{ productIds: string[] }>('/api/wishlist'));
        save('wishlist', []);
        dispatch(setWishlist(productIds));
      } catch {
        dispatch(setWishlist(guestWishes));
      }
    };
    // 2. Save guest changes, and price every changed cart on the server.
    let previous = getState();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pricing = false;
    const price = async () => {
      const { lines } = getState().cart;
      if (!lines.length) return dispatch(setCart({ lines, totals: null }));
      const quote = await quoteCart(lines).catch(() => null);
      // Ignore an answer to a cart that has changed again in the meantime.
      if (quote && getState().cart.lines === lines) {
        pricing = true;
        dispatch(setCart({ lines: quote.items, totals: quote.totals }));
        pricing = false;
      }
    };
    const unsubscribe = subscribe(() => {
      const state = getState();
      if (state.compare !== previous.compare) save('compare', state.compare.items);
      if (!user && state.wishlist !== previous.wishlist && state.wishlist.ready) save('wishlist', state.wishlist.ids);
      if (state.cart.lines !== previous.cart.lines && state.cart.ready) {
        if (!user) save('cart', state.cart.lines);
        if (!pricing) {
          clearTimeout(timer);
          timer = setTimeout(price, 200);
        }
      }
      previous = state;
    });

    // Started after the listener above, so a restored cart is priced too.
    if (!started.current) {
      started.current = true;
      // The attribute tells the browser tests that the page reacts to clicks.
      void start().finally(() => document.documentElement.setAttribute('data-ready', ''));
    }

    // 3. Keep several open tabs of a guest in step.
    const onStorage = (event: StorageEvent) => {
      if (user) return;
      if (event.key === 'easyshop.cart.v1') dispatch(setCart({ lines: load('cart', isLine) }));
      if (event.key === 'easyshop.wishlist.v1') dispatch(setWishlist(load('wishlist', isId)));
    };
    window.addEventListener('storage', onStorage);
    return () => {
      unsubscribe();
      clearTimeout(timer);
      window.removeEventListener('storage', onStorage);
    };
  }, [store, user]);

  return (
    <Provider store={store}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange nonce={nonce} storageKey="easyshop.theme">
        {children}
      </ThemeProvider>
    </Provider>
  );
}
