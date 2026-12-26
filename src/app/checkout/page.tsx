import { redirect } from 'next/navigation';

import CheckoutForm from '@/components/checkout/CheckoutForm';
import Breadcrumbs from '@/components/ui/Breadcrumbs';
import { currentUser } from '@/lib/auth/current-user';
import { getPayPalConfig } from '@/lib/payments/paypal';

export const metadata = { title: 'Checkout' };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, user] = await Promise.all([searchParams, currentUser()]);
  if (!user) redirect('/login?redirect=/checkout');
  const text = (key: string) => (typeof params[key] === 'string' ? (params[key] as string).slice(0, 200) : undefined);
  const buy = text('buy');
  const quantity = Number(text('qty') ?? 1);
  const paypal = getPayPalConfig();
  return (
    <div className="wrap">
      <Breadcrumbs items={[{ label: 'Cart', href: '/cart' }, { label: 'Checkout' }]} />
      <h1 className="mb-6 text-3xl">Checkout</h1>
      <CheckoutForm
        user={{ name: user.name, email: user.email }}
        buyNow={buy ? { productId: buy, quantity: Number.isInteger(quantity) && quantity >= 1 && quantity <= 100 ? quantity : 1, size: text('size'), color: text('color') } : null}
        paypal={{ enabled: Boolean(paypal), environment: paypal?.environment ?? null }}
        payment={text('payment')}
      />
    </div>
  );
}
