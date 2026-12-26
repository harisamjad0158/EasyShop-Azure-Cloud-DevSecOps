import type { Metadata } from 'next';

import Listing from '@/components/catalog/Listing';
import Breadcrumbs from '@/components/ui/Breadcrumbs';
import { readListQuery } from '@/lib/catalog';

export const metadata: Metadata = { title: 'Search' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SearchPage({ searchParams }: Props) {
  const query = readListQuery(await searchParams);
  const title = query.q ? `Results for “${query.q}”` : query.sort === 'newest' ? 'New arrivals' : 'All products';
  return (
    <div className="wrap">
      <Breadcrumbs items={[{ label: query.q ? 'Search' : title }]} />
      <h1 className="mb-6 break-words text-3xl">{title}</h1>
      <Listing path="/search" query={query} />
    </div>
  );
}
