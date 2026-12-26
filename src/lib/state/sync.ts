import { api } from '@/lib/utils';
import type { CartLine, Totals } from '@/types/product';

export type Quote = { items: CartLine[]; removed: string[]; totals: Totals };

const KEYS = { cart: 'easyshop.cart.v1', wishlist: 'easyshop.wishlist.v1', compare: 'easyshop.compare.v1' } as const;

/** Reads a saved list; damaged or foreign data counts as empty. */
export function load<T>(key: keyof typeof KEYS, valid: (value: unknown) => value is T): T[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEYS[key]) ?? '[]');
    return Array.isArray(value) ? value.filter(valid) : [];
  } catch {
    return [];
  }
}

export function store(key: keyof typeof KEYS, value: unknown[]) {
  try {
    if (value.length) localStorage.setItem(KEYS[key], JSON.stringify(value));
    else localStorage.removeItem(KEYS[key]);
  } catch {
    // Storage is full or blocked: the list still works until the page closes.
  }
}

export const isLine = (value: unknown): value is CartLine => {
  const line = value as CartLine | null;
  return typeof line?.productId === 'string' && Number.isInteger(line.quantity) && line.quantity >= 1 && line.quantity <= 100;
};
export const isId = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

/** What the server needs to know about a cart line; prices are never sent. */
export const toItems = (lines: CartLine[]) =>
  lines.map(({ productId, quantity, size, color }) => ({ productId, quantity, size, color }));

export const quoteCart = (lines: CartLine[]) => api<Quote>('/api/cart/quote', { body: { items: toItems(lines) } });

type ServerCart = {
  items: {
    quantity: number; size?: string; color?: string;
    product: { originalId: string; title: string; price: number; amount: number; image?: string[]; shop_category: string } | null;
  }[];
};

export async function fetchCart(): Promise<CartLine[]> {
  const cart = await api<ServerCart>('/api/cart');
  return cart.items.flatMap(({ product, quantity, size, color }) =>
    product
      ? [{
          productId: product.originalId, title: product.title, image: product.image?.[0] ?? '', shop: product.shop_category,
          price: product.price, stock: product.amount, quantity,
          ...(size ? { size } : {}), ...(color ? { color } : {}),
        }]
      : []);
}
