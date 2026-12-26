import type { Metadata } from 'next';

import CompareTable from '@/components/product/CompareTable';
import Breadcrumbs from '@/components/ui/Breadcrumbs';

export const metadata: Metadata = { title: 'Compare products' };

export default function Page() {
  return (
    <div className="wrap">
      <Breadcrumbs items={[{ label: 'Compare' }]} />
      <h1 className="mb-6 text-3xl">Compare products</h1>
      <CompareTable />
    </div>
  );
}
