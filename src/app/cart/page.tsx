import type { Metadata } from 'next';

import CartPage from '@/components/cart/CartPage';
import Breadcrumbs from '@/components/ui/Breadcrumbs';

export const metadata: Metadata = { title: 'Cart' };

export default function Page() {
  return (
    <div className="wrap">
      <Breadcrumbs items={[{ label: 'Cart' }]} />
      <h1 className="mb-6 text-3xl">Cart</h1>
      <CartPage />
    </div>
  );
}
