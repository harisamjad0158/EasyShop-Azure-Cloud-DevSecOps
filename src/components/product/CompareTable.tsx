'use client';

import { Scale, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import Empty from '@/components/ui/Empty';
import { categoryLabel, colorOf, findShop, productHref } from '@/lib/shops';
import { useAppDispatch, useAppSelector, useShop } from '@/lib/state/hooks';
import { loadProducts } from '@/lib/state/load-products';
import { setQuickView } from '@/lib/state/store';
import { formatPrice } from '@/lib/utils';
import type { Product } from '@/types/product';

import ProductImage from './ProductImage';

const ROWS: [string, (product: Product) => string][] = [
  ['Price', (p) => formatPrice(p.price)],
  ['Availability', (p) => (p.stock ? `${p.stock} in stock` : 'Sold out')],
  ['Catalogue rating', (p) => (p.rating ? `${p.rating} out of 5` : 'Not rated')],
  ['Department', (p) => findShop(p.shop)?.label ?? p.shop],
  ['Category', (p) => p.categories.map(categoryLabel).join(', ')],
  ['Colours', (p) => p.colors.map((c) => colorOf(c).name).join(', ') || 'None listed'],
  ['Sizes', (p) => p.sizes.join(', ').toUpperCase() || 'None listed'],
  ['Sold per', (p) => p.unit ?? 'Not listed'],
];

export default function CompareTable() {
  const dispatch = useAppDispatch();
  const ready = useAppSelector((state) => state.wishlist.ready);
  const items = useAppSelector((state) => state.compare.items);
  const { toggleCompare } = useShop();
  const [products, setProducts] = useState<Product[]>([]);
  const ids = items.map((item) => item.id).join(' ');

  useEffect(() => {
    if (!ids) return;
    let current = true;
    loadProducts(ids.split(' ')).then((found) => current && setProducts(found)).catch(() => undefined);
    return () => {
      current = false;
    };
  }, [ids]);

  if (ready && !items.length) return <Empty icon={Scale} title="Nothing to compare yet" text="Use the scales button on up to four products to see them side by side." href="/search" action="Find products" />;
  const shown = products.filter((product) => items.some((item) => item.id === product.id));
  if (!shown.length) return <div className="h-72 animate-pulse rounded-lg bg-surface" role="status" aria-label="Loading comparison" />;

  return (
    <div className="panel overflow-x-auto" tabIndex={0} role="region" aria-label="Product comparison">
      <table className="w-full min-w-[40rem] table-fixed text-left text-sm">
        <thead>
          <tr>
            <th className="w-36 p-4"><span className="sr-only">Property</span></th>
            {shown.map((product) => (
              <th key={product.id} scope="col" className="border-l p-4 align-top font-normal">
                <span className="relative mb-3 block aspect-square max-w-44 overflow-hidden rounded-md bg-white">
                  <ProductImage src={product.images[0]} alt="" sizes="176px" className="p-3" />
                  <button type="button" className="absolute right-1 top-1 rounded-full bg-white p-1.5 text-[#1F2937]" aria-label={`Remove ${product.title} from comparison`} onClick={() => toggleCompare(product)}><X className="h-4 w-4" aria-hidden /></button>
                </span>
                <Link href={productHref(product.id)} className="line-clamp-2 font-semibold hover:text-accent-text">{product.title}</Link>
                <button type="button" className="btn-accent mt-3 h-10 w-full px-2" disabled={!product.stock} onClick={() => dispatch(setQuickView(product))}>{product.stock ? 'Buy' : 'Sold out'}</button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([label, value]) => (
            <tr key={label} className="border-t"><th scope="row" className="p-4 font-medium text-muted">{label}</th>{shown.map((product) => <td key={product.id} className="border-l p-4">{value(product)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
