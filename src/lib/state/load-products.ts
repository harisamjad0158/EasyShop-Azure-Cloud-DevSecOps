'use server';

import { getProducts } from '@/lib/catalog';
import type { Product } from '@/types/product';

/** Public catalogue data for a list of ids (wishlist, comparison). */
export async function loadProducts(ids: string[]): Promise<Product[]> {
  if (!Array.isArray(ids)) return [];
  return getProducts(ids.filter((id) => typeof id === 'string' && id.length <= 200).slice(0, 100));
}
