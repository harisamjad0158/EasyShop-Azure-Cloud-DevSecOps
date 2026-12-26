import { Package } from 'lucide-react';
import { redirect } from 'next/navigation';

import OrderCard from '@/components/account/OrderCard';
import Empty from '@/components/ui/Empty';
import Notice from '@/components/ui/Notice';
import { currentUser } from '@/lib/auth/current-user';
import { customerOrders } from '@/lib/commerce/orders-view';

export const metadata = { title: 'Orders' };

const MESSAGES: Record<string, string> = {
  retry: 'PayPal has not confirmed the payment yet. Your order is saved. Choose “Check payment” in a moment.',
  review: 'PayPal reported a payment that does not match the order. We have to check it before the order continues.',
};

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await currentUser();
  if (!user) redirect('/login?redirect=/profile/orders');
  const orders = await customerOrders(user.id);
  const message = MESSAGES[String((await searchParams).payment)];
  return (
    <div className="space-y-4">
      <h1 className="text-2xl">Orders</h1>
      {message && <Notice tone="error">{message}</Notice>}
      {orders.length ? orders.map((order, index) => <OrderCard key={order.id} order={order} open={index === 0} />)
        : <Empty icon={Package} title="No orders yet" text="Your orders appear here with their status and payment." href="/search" action="Start shopping" />}
    </div>
  );
}
