import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import Listing from '@/components/catalog/Listing';
import Breadcrumbs from '@/components/ui/Breadcrumbs';
import { getMenu, readListQuery } from '@/lib/catalog';
import { categoryLabel, findShop, shopHref } from '@/lib/shops';

type Props = { params: Promise<{ shop: string; category: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const decode = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: categoryLabel(decode((await params).category)) };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { shop: slug, category: raw } = await params;
  const shop = findShop(slug);
  const category = decode(raw);
  const known = (await getMenu()).find((entry) => entry.slug === slug)?.categories.some((entry) => entry.value === category);
  if (!shop || !known) notFound();
  return (
    <div className="wrap">
      <Breadcrumbs items={[{ label: shop.label, href: shopHref(slug) }, { label: categoryLabel(category) }]} />
      <h1 className="mb-6 text-3xl">{categoryLabel(category)}</h1>
      <Listing path={shopHref(slug, category)} query={readListQuery(await searchParams, { shop: slug, category })} />
    </div>
  );
}
