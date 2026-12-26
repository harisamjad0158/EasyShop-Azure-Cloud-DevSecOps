import type { Metadata } from 'next';

import Wishlist from '@/components/account/Wishlist';
import Breadcrumbs from '@/components/ui/Breadcrumbs';

export const metadata: Metadata = { title: 'Wishlist' };

export default function Page() {
  return (
    <div className="wrap">
      <Breadcrumbs items={[{ label: 'Wishlist' }]} />
      <h1 className="mb-6 text-3xl">Wishlist</h1>
      <Wishlist />
    </div>
  );
}
