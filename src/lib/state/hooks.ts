'use client';

import { useMemo } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';

import { api } from '@/lib/utils';
import type { CartLine, Product } from '@/types/product';

import { fetchCart } from './sync';
import {
  COMPARE_LIMIT, dropLine, limitFor, putLine, setCart, setCartOpen, setCompare, setWishlist, showToast,
  type AppDispatch, type AppStore, type RootState,
} from './store';

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const useAppStore = useStore.withTypes<AppStore>();

type Choice = { quantity?: number; size?: string; color?: string };

export const toLine = (product: Product, { quantity = 1, size, color }: Choice = {}): CartLine => ({
  productId: product.id,
  title: product.title,
  image: product.images[0] ?? '',
  shop: product.shop,
  price: product.price,
  stock: product.stock,
  quantity: Math.max(1, Math.min(quantity, limitFor(product.stock))),
  ...(size ? { size } : {}),
  ...(color ? { color } : {}),
});

/** Runs one request at a time, so quick clicks reach the server in their order. */
function createQueue() {
  let last: Promise<unknown> = Promise.resolve();
  return <T,>(request: () => Promise<T>): Promise<T> => {
    const result = last.then(request);
    last = result.catch(() => undefined);
    return result;
  };
}

/**
 * Cart, wishlist and compare actions. The screen changes at once; for signed-in
 * customers the server is told too, and if it refuses, its version is shown.
 */
export function useShop() {
  const store = useAppStore();

  return useMemo(() => {
    const { dispatch, getState } = store;
    const signedIn = () => getState().auth.user !== null;
    const fail = (error: unknown) =>
      dispatch(showToast({ tone: 'error', text: error instanceof Error ? error.message : 'Something went wrong' }));

    // Changes made before the saved cart has arrived would be overwritten by it.
    const loaded = () => new Promise<void>((resolve) => {
      const ready = () => getState().cart.ready && getState().wishlist.ready;
      if (ready()) return resolve();
      const stop = store.subscribe(() => {
        if (!ready()) return;
        stop();
        resolve();
      });
    });

    const inOrder = createQueue();

    const save = async (request: () => Promise<unknown>) => {
      if (!signedIn()) return true;
      try {
        await inOrder(request);
        return true;
      } catch (error) {
        fail(error);
        await fetchCart().then((lines) => dispatch(setCart({ lines }))).catch(() => undefined);
        return false;
      }
    };

    const persist = (line: CartLine) => {
      dispatch(putLine(line));
      return save(() =>
        api('/api/cart', { body: { productId: line.productId, quantity: line.quantity, size: line.size, color: line.color } }));
    };

    return {
      async add(product: Product, choice: Choice = {}) {
        await loaded();
        const existing = getState().cart.lines.find((line) => line.productId === product.id);
        const wanted = (existing?.quantity ?? 0) + (choice.quantity ?? 1);
        const limit = limitFor(product.stock);
        if (limit < 1) return fail(new Error('This product is sold out'));
        const line = toLine(product, {
          quantity: wanted,
          size: choice.size ?? existing?.size,
          color: choice.color ?? existing?.color,
        });
        if (await persist(line)) {
          dispatch(setCartOpen(true));
          dispatch(showToast(
            wanted > limit
              ? { tone: 'error', text: `Only ${limit} available. Your cart has the maximum.` }
              : { tone: 'success', text: `${product.title} is in your cart` },
          ));
        }
      },
      setQuantity(line: CartLine, quantity: number) {
        if (!Number.isInteger(quantity) || quantity < 1) return;
        const limit = limitFor(line.stock);
        if (quantity > limit) fail(new Error(`Only ${limit} available`));
        void persist({ ...line, quantity: Math.min(quantity, limit) });
      },
      remove(productId: string) {
        dispatch(dropLine(productId));
        void save(() => api(`/api/cart/${encodeURIComponent(productId)}`, { method: 'DELETE' }));
      },
      clear() {
        dispatch(setCart({ lines: [], totals: null }));
        void save(() => api('/api/cart', { method: 'DELETE' }));
      },
      async toggleWish(productId: string, title: string) {
        await loaded();
        const { ids } = getState().wishlist;
        const saved = ids.includes(productId);
        dispatch(setWishlist(saved ? ids.filter((id) => id !== productId) : [...ids, productId]));
        dispatch(showToast({ tone: 'success', text: saved ? `${title} was removed from your wishlist` : `${title} is on your wishlist` }));
        if (!signedIn()) return;
        try {
          await inOrder(() => (saved
            ? api(`/api/wishlist?productId=${encodeURIComponent(productId)}`, { method: 'DELETE' })
            : api('/api/wishlist', { body: { productIds: [productId] } })));
        } catch (error) {
          dispatch(setWishlist(ids));
          fail(error);
        }
      },
      toggleCompare(product: Pick<Product, 'id' | 'title' | 'images'>) {
        const { items } = getState().compare;
        if (items.some((item) => item.id === product.id)) {
          dispatch(setCompare(items.filter((item) => item.id !== product.id)));
        } else if (items.length >= COMPARE_LIMIT) {
          fail(new Error(`You can compare up to ${COMPARE_LIMIT} products`));
        } else {
          dispatch(setCompare([...items, { id: product.id, title: product.title, images: product.images }]));
        }
      },
    };
  }, [store]);
}
