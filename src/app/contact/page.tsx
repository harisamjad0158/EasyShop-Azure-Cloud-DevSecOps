import type { Metadata } from 'next';
import Link from 'next/link';

import Breadcrumbs from '@/components/ui/Breadcrumbs';
import { DEMO_TAX_FEE, SHIPPING_FEE } from '@/lib/commerce/checkout-pricing';
import { formatPrice } from '@/lib/utils';

export const metadata: Metadata = { title: 'Help' };

const QUESTIONS = [
  { q: 'How can I pay?', a: 'In cash when the order arrives. PayPal appears at checkout when the shop owner has set it up.' },
  { q: 'What does shipping cost?', a: `${formatPrice(SHIPPING_FEE)} per order, whatever its size. A flat demo tax of ${formatPrice(DEMO_TAX_FEE)} is added. Both are shown before you order.` },
  { q: 'Can I cancel an order?', a: 'Yes. Open your orders and choose Cancel while the order is pending. The products go back into stock.' },
  { q: 'Is my cart saved?', a: 'Without an account it is kept in this browser. When you sign in, it is added to the cart of your account.' },
  { q: 'Will I really receive the products?', a: 'No. EasyShop is a demonstration shop, so orders are stored but nothing is shipped.' },
];

export default function HelpPage() {
  return (
    <div className="wrap max-w-3xl">
      <Breadcrumbs items={[{ label: 'Help' }]} />
      <h1 className="mb-6 text-3xl">Help</h1>
      <div className="space-y-3">
        {QUESTIONS.map(({ q, a }) => (
          <details key={q} className="panel group px-5 py-4" open={q === QUESTIONS[0].q}>
            <summary className="font-semibold">{q}</summary>
            <p className="mt-2 text-muted">{a}</p>
          </details>
        ))}
      </div>
      <p className="mt-8 text-muted">Questions about an order? You find its number and status under <Link href="/profile/orders" className="link">your orders</Link>.</p>
    </div>
  );
}
