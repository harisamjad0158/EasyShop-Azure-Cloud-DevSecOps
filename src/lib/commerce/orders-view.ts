import 'server-only';

import dbConnect from '@/lib/db';
import { existingImages } from '@/lib/images';
import Order, { type IOrder } from '@/lib/models/order';
import Product from '@/lib/models/product';

type Stored = IOrder & { _id: { toString(): string }; createdAt: Date };

/** Orders as plain data for the account pages. */
export async function customerOrders(userId: string, orderId?: string) {
  await dbConnect();
  const orders = (await Order.find({ user: userId, hiddenByCustomer: { $ne: true }, ...(orderId ? { _id: orderId } : {}) })
    .sort({ createdAt: -1 }).limit(100).lean()) as unknown as Stored[];
  const products = (await Product.find({ originalId: { $in: orders.flatMap((order) => order.items.map((item) => item.product)) } })
    .select('originalId title image').lean()) as unknown as { originalId: string; title: string; image?: string[] }[];

  return orders.map((order) => ({
    id: order._id.toString(),
    createdAt: order.createdAt.toISOString(),
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    paypalStarted: Boolean(order.paypalOrderId),
    totals: { subtotal: order.subtotal ?? order.total, shipping: order.shipping ?? 0, tax: order.tax ?? 0, total: order.total },
    address: {
      fullName: order.shippingAddress.fullName, address: order.shippingAddress.address, city: order.shippingAddress.city,
      postalCode: order.shippingAddress.postalCode, country: order.shippingAddress.country,
    },
    contact: order.contact?.email ? { email: order.contact.email, phone: order.contact.phone } : null,
    items: order.items.map((item) => {
      const product = products.find((entry) => entry.originalId === item.product);
      return {
        productId: item.product, title: product?.title ?? 'Product no longer sold', image: existingImages(product?.image)[0] ?? '',
        quantity: item.quantity, price: item.price, size: item.size, color: item.color,
      };
    }),
  }));
}

export type CustomerOrder = Awaited<ReturnType<typeof customerOrders>>[number];
