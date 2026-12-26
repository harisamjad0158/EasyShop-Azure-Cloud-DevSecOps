import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';

import { call, card, closeDialog, expect, fillCheckout, signUp, stockOf, test } from './helpers';

async function toCheckout(page: Page, path: string) {
  await signUp(page);
  await page.goto(path);
  const id = (await card(page).getAttribute('data-id'))!;
  const before = await stockOf(page, id);
  await card(page).getByTestId('add-to-cart').click();
  await expect(page.getByTestId('drawer-subtotal')).toBeVisible();
  await page.getByTestId('drawer-checkout').click();
  await fillCheckout(page);
  return { id, before };
}

test('cash on delivery: one unpaid order, stock reserved, cancel gives it back', async ({ page }) => {
  const { id, before } = await toCheckout(page, '/shops/gadgets/laptops');
  await page.getByTestId('place-order').dblclick();
  await page.waitForURL('**/checkout/success?order=*');
  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible();
  await expect(page.getByTestId('payment-status')).toHaveText('Cash on delivery, not paid yet');
  const number = await page.getByTestId('order-number').innerText();
  await expect(page.getByTestId('cart-count')).toHaveCount(0);

  const { data } = await call(page, '/api/orders');
  const orders = data.orders ?? data;
  expect(orders).toHaveLength(1);
  expect(orders[0]).toMatchObject({ paymentMethod: 'COD', paymentStatus: 'pending', status: 'pending' });
  expect(await stockOf(page, id)).toBe(before - 1);

  await page.goto('/profile/orders');
  await expect(page.getByTestId('order-number')).toHaveText(number);
  await page.getByTestId('cancel-order').click();
  await page.getByTestId('confirm-cancel').click();
  await expect.poll(() => stockOf(page, id)).toBe(before);
});

test('buy now orders one product and leaves the cart alone', async ({ page }) => {
  await signUp(page);
  await page.goto('/shops/gadgets/laptops');
  await card(page).getByTestId('add-to-cart').click();
  await closeDialog(page);
  await page.goto('/shops/furniture');
  await card(page).getByRole('heading').getByRole('link').click();
  await page.getByTestId('buy-now').click();
  await expect(page.getByTestId('checkout-line')).toHaveCount(1);
  await fillCheckout(page);
  await page.getByTestId('place-order').click();
  await page.waitForURL('**/checkout/success?order=*');
  await expect(page.getByTestId('cart-count')).toHaveText('1');
});

test('checkout asks guests to sign in and checks the fields', async ({ page }) => {
  await page.goto('/shops/gadgets/laptops');
  await card(page).getByTestId('add-to-cart').click();
  await page.getByTestId('drawer-checkout').click();
  await page.waitForURL('**/login?redirect=*');
  await signUp(page);
  await page.goto('/checkout');
  await page.getByTestId('place-order').click();
  await expect(page).toHaveURL(/\/checkout$/);
  expect(await page.getByLabel('Phone').evaluate((field: HTMLInputElement) => field.validity.valid)).toBe(false);
});

test.describe('order rules', () => {
  test.use({ allowed: ['409 (', '400 ('] });
  test('no duplicate for the same key, none without stock', async ({ page }) => {
    await signUp(page);
    const id = (await call(page, '/api/products?limit=1&shop_category=gadgets&availability=in-stock')).data?.products?.[0]?.originalId
      ?? (await call(page, '/api/products?limit=1&shop_category=gadgets')).data.products[0].originalId;
    const address = { title: 'T', streetAddress: 'S 1', city: 'Bremen', zip: '28195', country: 'Germany' };
    const body = (quantity: number) => ({ shippingAddress: address, billingAddress: address, paymentMethod: 'COD', buyNow: true, items: [{ productId: id, quantity }] });
    const key = { 'Idempotency-Key': randomUUID() };
    const [a, b] = await Promise.all([call(page, '/api/orders', 'POST', body(1), key), call(page, '/api/orders', 'POST', body(1), key)]);
    const again = await call(page, '/api/orders', 'POST', body(1), key);
    const ids = new Set([a, b, again].map((reply) => reply.data?.order?._id).filter(Boolean));
    expect(ids.size).toBe(1);
    const list = (await call(page, '/api/orders')).data;
    expect((list.orders ?? list).length).toBe(1);
    const stock = await stockOf(page, id);
    if (stock < 100) expect((await call(page, '/api/orders', 'POST', body(stock + 1), { 'Idempotency-Key': randomUUID() })).status).toBe(409);
  });
});

test.describe('PayPal (local mock)', () => {
  const toPayPal = async (page: Page, path: string) => {
    const state = await toCheckout(page, path);
    await expect(page.getByText('Mock, no real payment')).toBeVisible();
    await page.getByTestId('pay-paypal').check();
    await page.getByTestId('place-order').click();
    await expect(page.getByRole('heading', { name: 'Mock PayPal' })).toBeVisible();
    return state;
  };
  const latest = async (page: Page) => {
    const { data } = await call(page, '/api/orders');
    return (data.orders ?? data)[0];
  };

  test('pays, and only then the order is paid and the cart empty', async ({ page }) => {
    await toPayPal(page, '/shops/furniture/sofa');
    await page.getByRole('button', { name: 'Pay now' }).click();
    await expect(page.getByTestId('payment-status')).toHaveText('PayPal, paid');
    await expect(page.getByTestId('cart-count')).toHaveCount(0);
    expect(await latest(page)).toMatchObject({ paymentStatus: 'paid', status: 'processing' });
  });

  for (const [button, note] of [['Cancel and return', 'You cancelled'], ['Pay with a declined card', 'declined the payment']] as const) {
    test(`${button}: nothing paid, stock returned, cart kept`, async ({ page }) => {
      const { id, before } = await toPayPal(page, button.startsWith('Cancel') ? '/shops/bags' : '/shops/books');
      await page.getByRole('button', { name: button }).click();
      await expect(page.getByText(note)).toBeVisible();
      await expect(page.getByTestId('checkout-line')).toHaveCount(1);
      expect(await stockOf(page, id)).toBe(before);
      expect((await latest(page)).paymentStatus).toBe('failed');
    });
  }

  test('lost connection: stays unpaid until checked with PayPal', async ({ page }) => {
    await toPayPal(page, '/shops/bakery');
    await page.getByRole('button', { name: 'Pay, but lose the connection' }).click();
    await expect(page.getByText('PayPal has not confirmed the payment yet')).toBeVisible();
    await expect(page.getByTestId('payment-status')).toHaveText('PayPal, waiting for payment');
    await page.getByRole('link', { name: 'Check payment' }).click();
    await expect(page.getByTestId('payment-status')).toHaveText('PayPal, paid');
  });

  test('wrong amount is never shown as paid', async ({ page }) => {
    await toPayPal(page, '/shops/medicine');
    await page.getByRole('button', { name: 'Pay a wrong amount' }).click();
    await expect(page.getByText('does not match the order')).toBeVisible();
    expect((await latest(page)).paymentStatus).toBe('review');
  });
});
