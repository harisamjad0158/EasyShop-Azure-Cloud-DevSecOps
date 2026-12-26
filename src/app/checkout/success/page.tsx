import { CheckCircle2, Clock } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import OrderCard from '@/components/account/OrderCard';
import { currentUser } from '@/lib/auth/current-user';
import { customerOrders } from '@/lib/commerce/orders-view';
import { orderNumber } from '@/lib/utils';
import { orderIdSchema } from '@/lib/validation/commerce';

export const metadata = { title: 'Order confirmation' };

export default async function SuccessPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await currentUser();
  if (!user) redirect('/login?redirect=/profile/orders');
  const id = orderIdSchema.safeParse((await searchParams).order);
  // The text depends on the stored order, never on what the address claims.
  const [order] = id.success ? await customerOrders(user.id, id.data) : [];
  if (!order) notFound();
  const paid = order.paymentStatus === 'paid';
  const cod = order.paymentMethod !== 'paypal';
  const Icon = paid || cod ? CheckCircle2 : Clock;
  return (
    <div className="wrap max-w-3xl space-y-6 py-10" data-testid="confirmation">
      <div className="text-center">
        <Icon className="mx-auto h-14 w-14 text-success" strokeWidth={1.5} aria-hidden />
        <h1 className="mt-3 text-3xl">{order.status === 'cancelled' ? 'This order was cancelled' : paid || cod ? 'Thank you for your order' : 'Your order is waiting for payment'}</h1>
        <p className="mt-2 text-muted">Order number <strong className="text-ink">{orderNumber(order.id)}</strong>. {paid ? 'PayPal confirmed your payment.' : cod ? 'Please pay in cash when it arrives.' : 'You can pay from your orders.'}</p>
      </div>
      <OrderCard order={order} open />
      <div className="flex flex-wrap justify-center gap-3"><Link href="/profile/orders" className="btn-line">See all orders</Link><Link href="/" className="btn-accent">Continue shopping</Link></div>
    </div>
  );
}
