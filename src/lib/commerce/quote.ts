import { z } from 'zod';

import { calculateCheckoutTotal } from '@/lib/commerce/checkout-pricing';
import { existingImages } from '@/lib/images';
import Product from '@/lib/models/product';
import { checkoutItemSchema } from '@/lib/validation/commerce';

export const quoteSchema = z.strictObject({ items: z.array(checkoutItemSchema).max(100) });

export type QuoteItem = z.infer<typeof checkoutItemSchema>;

type StoredProduct = {
  originalId: string; title: string; price: number; amount: number;
  image?: string[]; sizes?: string[]; colors?: string[]; shop_category: string;
};

/**
 * Prices a cart from the database. Unknown products are dropped, quantities are
 * limited to the stock, and a price sent by the browser is never used.
 */
export async function quoteItems(items: QuoteItem[]) {
  const merged = new Map(items.map((item) => [item.productId, item]));
  const products = (await Product.find({ originalId: { $in: [...merged.keys()] } }).lean()) as unknown as StoredProduct[];
  const byId = new Map(products.map((product) => [product.originalId, product]));

  const lines = [...merged.values()].flatMap((item) => {
    const product = byId.get(item.productId);
    if (!product) return [];
    return [{
      productId: product.originalId,
      title: product.title,
      image: existingImages(product.image)[0] ?? '',
      shop: product.shop_category,
      price: product.price,
      stock: product.amount,
      quantity: Math.max(1, Math.min(item.quantity, product.amount, 100)),
      ...(item.size && product.sizes?.includes(item.size) ? { size: item.size } : {}),
      ...(item.color && product.colors?.includes(item.color) ? { color: item.color } : {}),
    }];
  });

  const available = lines.filter((line) => line.stock > 0);
  return {
    items: lines,
    removed: [...merged.keys()].filter((id) => !byId.has(id)),
    totals: available.length
      ? calculateCheckoutTotal(available)
      : { subtotal: 0, shipping: 0, tax: 0, total: 0 },
  };
}
