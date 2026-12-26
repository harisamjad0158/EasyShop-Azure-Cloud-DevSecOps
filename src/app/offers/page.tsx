import type { Metadata } from 'next';

import Listing from '@/components/catalog/Listing';
import Breadcrumbs from '@/components/ui/Breadcrumbs';
import { readListQuery } from '@/lib/catalog';

export const metadata: Metadata = { title: 'Offers' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function OffersPage({ searchParams }: Props) {
  const query = { ...readListQuery(await searchParams), onSale: true };
  return (
    <div className="wrap">
      <Breadcrumbs items={[{ label: 'Offers' }]} />
      <h1 className="text-3xl">Offers</h1>
      <p className="mb-6 mt-1 text-muted">Products whose price is lower than before.</p>
      <Listing path="/offers" query={query} saleFixed />
    </div>
  );
}
