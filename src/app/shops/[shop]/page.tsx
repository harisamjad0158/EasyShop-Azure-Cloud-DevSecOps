import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import Listing from '@/components/catalog/Listing';
import Breadcrumbs from '@/components/ui/Breadcrumbs';
import { readListQuery } from '@/lib/catalog';
import { findShop, shopHref } from '@/lib/shops';

type Props = { params: Promise<{ shop: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = findShop((await params).shop);
  return { title: shop?.label ?? 'Not found', description: shop?.blurb };
}

export default async function ShopPage({ params, searchParams }: Props) {
  const shop = findShop((await params).shop);
  if (!shop) notFound();
  return (
    <div className="wrap">
      <Breadcrumbs items={[{ label: 'Departments', href: '/shops' }, { label: shop.label }]} />
      <h1 className="text-3xl">{shop.label}</h1>
      <p className="mb-6 mt-1 text-muted">{shop.blurb}</p>
      <Listing path={shopHref(shop.slug)} query={readListQuery(await searchParams, { shop: shop.slug })} />
    </div>
  );
}
