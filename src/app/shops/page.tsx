import type { Metadata } from 'next';
import Link from 'next/link';

import ProductImage from '@/components/product/ProductImage';
import Breadcrumbs from '@/components/ui/Breadcrumbs';
import { getMenu } from '@/lib/catalog';
import { findShop, shopHref } from '@/lib/shops';

export const metadata: Metadata = { title: 'All departments' };

export default async function ShopsPage() {
  const menu = await getMenu();
  return (
    <div className="wrap">
      <Breadcrumbs items={[{ label: 'Departments' }]} />
      <h1 className="mb-6 text-3xl">All departments</h1>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {menu.map((entry) => {
          const shop = findShop(entry.slug)!;
          return (
            <li key={entry.slug}>
              <Link href={shopHref(entry.slug)} className="panel group flex items-center gap-5 p-4 transition-shadow hover:shadow-card">
                <span className="relative h-24 w-24 shrink-0 overflow-hidden rounded-md bg-white"><ProductImage src={shop.image} alt="" sizes="96px" className="p-2 transition-transform duration-300 group-hover:scale-105" /></span>
                <span>
                  <span className="block text-lg font-semibold">{shop.label}</span>
                  <span className="block text-sm text-muted">{shop.blurb}</span>
                  <span className="mt-1 block text-sm font-medium text-accent-text">{entry.total} products</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
