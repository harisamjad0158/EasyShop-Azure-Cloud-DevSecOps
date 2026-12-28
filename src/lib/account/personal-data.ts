import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';

import { CheckoutError } from '@/lib/commerce/checkout-service';
import { changeOrderStatus } from '@/lib/commerce/order-service';
import Cart from '@/lib/models/cart';
import Order from '@/lib/models/order';
import User from '@/lib/models/user';
import { assertNotPaidAtPayPal } from '@/lib/payments/order-payments';

const REMOVED = 'removed';

/** Everything that is stored about a customer, for the download (GDPR articles 15 and 20). */
export async function exportPersonalData(userId: string) {
  const user = await User.findById(userId).select('+password +googleSub');
  if (!user) return null;
  const [cart, orders] = await Promise.all([
    Cart.findOne({ user: userId }).select('-_id -__v -user').lean(),
    // Includes the orders that the customer took off the list.
    Order.find({ user: userId }).select('-__v -user -idempotencyKey -requestFingerprint').sort({ createdAt: -1 }).lean(),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    account: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar ?? null,
      addresses: user.addresses ?? [],
      googleAccountId: user.googleSub ?? null,
      hasPassword: Boolean(user.password),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    wishlist: user.wishlist ?? [],
    cart,
    orders,
  };
}

/** The update that removes the customer from a closed order. Items, amounts and dates stay for the shop. */
export function anonymousOrder(pseudonym = `deleted-${randomUUID()}`) {
  const address = { fullName: REMOVED, address: REMOVED, city: REMOVED, postalCode: REMOVED, country: REMOVED };
  return {
    $set: { user: pseudonym, shippingAddress: address },
    $unset: { billingAddress: 1, contact: 1, idempotencyKey: 1, requestFingerprint: 1 },
  } as const;
}

/**
 * Deletes the account, cart and wishlist, and removes the customer from all orders. Unpaid open orders are cancelled
 * first, so their stock goes back. An order that is being prepared, shipped or checked needs the address: it stops the
 * deletion before anything has changed.
 */
export async function deletePersonalData(userId: string) {
  const open = await Order.find({ user: userId, status: { $in: ['pending', 'processing', 'shipped'] } })
    .select('status paymentStatus')
    .lean();
  const blocked = await Order.exists({ user: userId, paymentStatus: 'review' });
  if (blocked || open.some((order) => order.status !== 'pending' || order.paymentStatus === 'paid')) {
    throw new CheckoutError('An order is still being processed. Please delete your account when it is complete.', 409);
  }

  for (const order of open) {
    const id = order._id.toString();
    await assertNotPaidAtPayPal(userId, id);
    await changeOrderStatus(id, userId, 'user', 'cancelled');
  }

  await mongoose.connection.transaction(async (session) => {
    // A new order may have arrived in the meantime.
    if (await Order.exists({ user: userId, status: { $nin: ['delivered', 'cancelled'] } }).session(session)) {
      throw new CheckoutError('An order was just placed. Please try again.', 409);
    }
    await Order.updateMany({ user: userId }, anonymousOrder(), { session });
    await Cart.deleteOne({ user: userId }, { session });
    await User.deleteOne({ _id: userId }, { session });
  });
}
