/**
 * Removes personal data that is no longer needed. Runs every day (deploy/gke/app/retention.yaml).
 *
 *   node scripts/retention.ts [--dry-run]        (Node 24 runs TypeScript directly)
 *
 * - Deletes carts that were not changed for RETENTION_CART_DAYS (default 90).
 * - Removes name, address, contact and account from delivered and cancelled orders that were not changed for
 *   RETENTION_ORDER_DAYS (default 365). Items, amounts and dates stay.
 * - Never touches open orders, orders with a payment under review, accounts or products.
 */
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';

function days(name: string, fallback: number): number {
  const value = process.env[name] === undefined ? fallback : Number(process.env[name]);
  if (!Number.isInteger(value) || value < 1) throw new Error(`${name} must be a whole number of days, at least 1`);
  return value;
}

const before = (count: number) => new Date(Date.now() - count * 24 * 60 * 60_000);

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is required');
  const dryRun = process.argv.includes('--dry-run');
  const cartDays = days('RETENTION_CART_DAYS', 90);
  const orderDays = days('RETENTION_ORDER_DAYS', 365);

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15_000 });
  const carts = mongoose.connection.collection('carts');
  const orders = mongoose.connection.collection('orders');

  const oldCarts = { updatedAt: { $lt: before(cartDays) } };
  const oldOrders = {
    updatedAt: { $lt: before(orderDays) },
    status: { $in: ['delivered', 'cancelled'] },
    paymentStatus: { $ne: 'review' },
    user: { $not: /^deleted-/ },
  };

  const found = { carts: await carts.countDocuments(oldCarts), orders: await orders.countDocuments(oldOrders) };
  let changed = { carts: 0, orders: 0 };
  if (!dryRun) {
    const removed = 'removed';
    const address = { fullName: removed, address: removed, city: removed, postalCode: removed, country: removed };
    changed = {
      carts: (await carts.deleteMany(oldCarts)).deletedCount,
      orders: (await orders.updateMany(oldOrders, {
        $set: { user: `deleted-${randomUUID()}`, shippingAddress: address },
        $unset: { billingAddress: 1, contact: 1, idempotencyKey: 1, requestFingerprint: 1 },
      })).modifiedCount,
    };
  }
  console.log(JSON.stringify({ dryRun, cartDays, orderDays, found, changed }));
}

main()
  .catch((error: unknown) => {
    console.error('Clean-up failed:', error instanceof Error ? error.message : 'unknown error');
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
