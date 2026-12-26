import { beforeEach, describe, expect, it, vi } from 'vitest';

const find = vi.hoisted(() => vi.fn());
vi.mock('@/lib/models/product', () => ({ default: { find } }));

import { quoteItems, quoteSchema } from '@/lib/commerce/quote';

const product = (overrides = {}) => ({ originalId: 'a', title: 'A', price: 20, amount: 5, shop_category: 'gadgets', ...overrides });
const stored = (...docs: unknown[]) => find.mockReturnValue({ lean: async () => docs });

beforeEach(() => find.mockReset());

describe('cart quote', () => {
  it('uses the database price, not the price of the browser', async () => {
    stored(product());
    const items = quoteSchema.parse({ items: [{ productId: 'a', quantity: 2, price: 0.01 }] }).items;
    const quote = await quoteItems(items);
    expect(quote.items[0]).toMatchObject({ price: 20, quantity: 2 });
    expect(quote.totals.subtotal).toBe(40);
    expect(quote.totals.total).toBe(quote.totals.subtotal + quote.totals.shipping + quote.totals.tax);
  });

  it('limits the quantity to the stock', async () => {
    stored(product({ amount: 3 }));
    expect((await quoteItems([{ productId: 'a', quantity: 9 }])).items[0].quantity).toBe(3);
  });

  it('drops unknown products and charges nothing for an empty cart', async () => {
    stored();
    expect(await quoteItems([{ productId: 'gone', quantity: 1 }])).toEqual({ items: [], removed: ['gone'], totals: { subtotal: 0, shipping: 0, tax: 0, total: 0 } });
  });

  it('keeps only options the product really has, and ignores missing pictures', async () => {
    stored(product({ sizes: ['m'], colors: ['red'], image: ['/groceryImages/does-not-exist.png'] }));
    const [line] = (await quoteItems([{ productId: 'a', quantity: 1, size: 'xxl', color: 'red' }])).items;
    expect(line).toMatchObject({ color: 'red', image: '' });
    expect(line).not.toHaveProperty('size');
  });
});
