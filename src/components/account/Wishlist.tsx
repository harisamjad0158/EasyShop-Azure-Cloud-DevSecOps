'use client';

import { Heart } from 'lucide-react';
import { useEffect, useState } from 'react';

import ProductCard from '@/components/product/ProductCard';
import Empty from '@/components/ui/Empty';
import { loadProducts } from '@/lib/state/load-products';
import { useAppSelector } from '@/lib/state/hooks';
import type { Product } from '@/types/product';

export default function Wishlist() {
  const { ids, ready } = useAppSelector((state) => state.wishlist);
  const [products, setProducts] = useState<Product[] | null>(null);
  const missing = ready && ids.some((id) => !products?.some((product) => product.id === id));

  useEffect(() => {
    if (!missing) return;
    let current = true;
    loadProducts(ids).then((found) => current && setProducts(found)).catch(() => current && setProducts([]));
    return () => {
      current = false;
    };
  }, [ids, missing]);

  if (ready && !ids.length) return <Empty icon={Heart} title="Your wishlist is empty" text="Tap the heart on a product to keep it here for later." href="/search" action="Find products" />;
  if (!ready || !products) return <div className="h-72 animate-pulse rounded-lg bg-surface" role="status" aria-label="Loading your wishlist" />;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4" data-testid="wishlist">
      {products.filter((product) => ids.includes(product.id)).map((product) => <li key={product.id}><ProductCard product={product} /></li>)}
    </ul>
  );
}
